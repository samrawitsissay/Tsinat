// End-to-end test: builds the extension into dist-e2e (pointing "Get help from
// Tsinat" at a fake cases server in the demo server), loads it into Chromium,
// enables the demo site, plays scenarios and checks alerts and reporting.
// Usage: npm run e2e
import { chromium } from "playwright";
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

if (existsSync(".env")) process.loadEnvFile(".env"); // optional GEMINI_API_KEY for the live check

const dist = path.resolve("dist-e2e");
const shots = path.resolve("test/screenshots");
mkdirSync(shots, { recursive: true });
const PORT = 8799;

execFileSync(process.execPath, ["scripts/build.mjs"], {
  stdio: "inherit",
  env: { ...process.env, SAFEHER_OUT: "dist-e2e", SAFEHER_SUPABASE_URL: `http://localhost:${PORT}`, SAFEHER_SUPABASE_ANON_KEY: "test-anon-key" },
});
const server = spawn(process.execPath, ["scripts/serve-demo.mjs"], { env: { ...process.env, PORT: String(PORT), FAKE_CASES: "1" }, stdio: "pipe" });
await new Promise((r) => server.stdout.once("data", r));

const ctx = await chromium.launchPersistentContext(mkdtempSync(path.join(tmpdir(), "safeher-")), {
  channel: "chromium",
  headless: true,
  viewport: { width: 1280, height: 800 },
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
});

let failed = 0;
const check = (cond, label) => { console.log(`${cond ? "PASS" : "FAIL"}  ${label}`); if (!cond) failed++; };

try {
  let [sw] = ctx.serviceWorkers();
  sw ??= await ctx.waitForEvent("serviceworker");
  const extId = new URL(sw.url()).host;

  // Options page (also opened automatically on install) -> enable the demo site.
  const options = await ctx.newPage();
  await options.goto(`chrome-extension://${extId}/options/options.html`);
  await options.waitForSelector(".site");
  await options.screenshot({ path: `${shots}/options.png`, fullPage: true });
  const r = await options.evaluate(() => chrome.runtime.sendMessage({ type: "safeher:setSite", siteId: "demo", enabled: true }));
  check(r?.ok, "demo site enabled");
  const regs = await options.evaluate(() => chrome.scripting.getRegisteredContentScripts());
  check(regs.length === 1 && regs[0].matches.includes("http://localhost/*"), "content script registered only for enabled site");

  // ---- Scenario: escalating ex ----
  const page = await ctx.newPage();
  await page.goto(`http://localhost:${PORT}/?scenario=stalker`);
  await page.waitForFunction(() => document.querySelectorAll(".msg").length >= 6, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  const levels = await page.$$eval("[data-safeher-message]", (els) => els.map((e) => [e.textContent, e.closest(".msg").dataset.direction, e.getAttribute("data-safeher-level")]));
  for (const [t, d, l] of levels) console.log(`      ${d} ${l ?? "-"}  ${t.slice(0, 70)}`);
  check(levels.filter(([, d]) => d === "out").every(([, , l]) => !l), "outgoing messages are never analysed");
  check(levels.some(([t, , l]) => t.includes("I know where you live") && l === "high"), "stalking message flagged high");
  check(levels.some(([t, , l]) => t.includes("photos of you") && l === "high"), "sextortion message flagged high");
  check(await page.locator("safeher-chip").count() >= 3, "inline alert chips shown");
  const blurred = await page.$$eval("[data-safeher-covered]", (e) => e.length);
  check(blurred >= 2, "high-concern messages covered");
  await page.screenshot({ path: `${shots}/demo-alerts.png` });

  // Open the detail panel from the last chip
  await page.locator("safeher-chip").last().locator("button").click();
  const panelText = await page.evaluate(() => document.querySelector("safeher-root").shadowRoot.getElementById("panel").innerText);
  check(/High concern/i.test(panelText) && /Things you could do/i.test(panelText), "detail panel shows level and suggestions");
  check(/never replies, blocks or reports on its own/.test(panelText), "panel states SafeHer never acts on its own");
  check(!/Report on/.test(panelText) && /Report & get help/.test(panelText), "demo chat: no platform reporting, help page offered");
  await page.screenshot({ path: `${shots}/demo-panel.png` });

  // ---- Report & get help page ----
  const [help] = await Promise.all([ctx.waitForEvent("page"), page.locator("safeher-root [data-act=help]").click()]);
  await help.waitForSelector("#incidentCard:not([hidden])");
  check((await help.textContent("#msgText")).includes("photos of you"), "help page shows the flagged message");
  check((await help.inputValue("#sender")) === "Dawit (new account)", "sender captured from the chat");
  check((await help.inputValue("#platform")) === "" && !(await help.$('#platform option[value="demo"]')), "demo chat isn't offered as a platform");
  await help.selectOption("#platform", "whatsapp");
  check(/Report/.test(await help.textContent("#planBox")) && /last 5 messages/.test(await help.textContent("#planBox")), "WhatsApp steps shown when chosen");
  check(!(await help.isHidden("#imagesCard")) && /StopNCII/.test(await help.textContent("#imagesCard")), "sextortion: image removal services offered");
  check(/7711/.test(await help.textContent("#directory")) && /Gandhi Memorial/.test(await help.textContent("#directory")), "Ethiopian help directory shown");
  check(/958\/2016/.test(await help.textContent("#lawsCard")), "laws explained");
  await help.click("#sendCase");
  check(/agree/.test(await help.textContent("#caseStatus")), "case not sent without consent");
  await help.selectOption("#contactMethod", "telegram");
  await help.fill("#contactValue", "@safe_contact");
  await help.selectOption("#language", "Afaan Oromo");
  await help.uncheck("#incLink");
  await help.check("#consent");
  await help.screenshot({ path: `${shots}/help-page.png`, fullPage: true });
  await help.click("#sendCase");
  await help.waitForSelector(".success", { timeout: 8000 });
  const ref = (await help.textContent(".success b")).trim();
  const got = await (await fetch(`http://localhost:${PORT}/__cases`)).json();
  check(/^TS-[A-Z2-9]{8}$/.test(ref) && got.length === 1 && got[0].reference === ref, `case delivered to Tsinat with reference ${ref}`);
  check(got[0].contact_value === "@safe_contact" && got[0].preferred_language === "Afaan Oromo" && got[0].site_url === null
    && got[0].sender === "Dawit (new account)" && got[0].categories.includes("sextortion"), "case holds exactly what the user chose to share");
  await help.close();

  // ---- Scenario: friendly chat must produce no alerts ----
  await page.goto(`http://localhost:${PORT}/?scenario=friends`);
  await page.waitForFunction(() => document.querySelectorAll(".msg").length >= 5, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  check(await page.locator("safeher-chip").count() === 0, "friendly chat: no false alarms");

  // ---- Live typed message ----
  await page.fill("#input", "I'm going to post your home address so everyone can visit you");
  await page.click("#recv");
  await page.waitForSelector("safeher-chip", { timeout: 5000 });
  check(true, "message typed at runtime is detected");

  // ---- Busy page (like WhatsApp: the page changes all the time) ----
  await page.evaluate(() => {
    const tick = document.body.appendChild(document.createElement("span"));
    window.__busy = setInterval(() => (tick.textContent = String(Date.now())), 100);
  });
  const chipsBefore = await page.locator("safeher-chip").count();
  await page.fill("#input", "I will kill you i know where you live");
  await page.click("#recv");
  const busyOk = await page.waitForFunction((n) => document.querySelectorAll("safeher-chip").length > n, chipsBefore, { timeout: 5000 })
    .then(() => true, () => false);
  check(busyOk, "message detected on a page that never stops changing");
  await page.evaluate(() => clearInterval(window.__busy));

  // ---- Popup manual scanner ----
  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 410, height: 640 });
  await popup.goto(`chrome-extension://${extId}/popup/popup.html`);
  await popup.fill("#msg", "Send me $500 by tomorrow or I'm posting your nudes on Instagram");
  await popup.click("#analyze");
  await popup.waitForSelector(".verdict");
  const verdict = await popup.textContent("#result");
  check(/High concern/.test(verdict) && /sextortion/i.test(verdict), "manual scan: sextortion = high concern");
  check(await popup.isVisible("#reportHelp"), "manual scan offers Report & get help");
  await popup.screenshot({ path: `${shots}/popup-high.png` });
  await popup.fill("#msg", "Happy birthday!! Hope you have an amazing day");
  await popup.click("#analyze");
  await popup.waitForFunction(() => document.querySelector(".verdict.none"));
  check(true, "manual scan: benign message = no clear concern");

  // ---- AI providers inside the service worker: an invalid key must fall back gracefully ----
  const scanInPopup = async (text) => {
    await popup.reload();
    await popup.fill("#msg", text);
    await popup.click("#analyze");
    await popup.waitForSelector(".verdict", { timeout: 60000 });
    return { text: await popup.textContent("#result"), note: await popup.locator(".warn").textContent({ timeout: 1000 }).catch(() => null) };
  };
  for (const [provider, field, bad] of [["claude", "claudeKey", "sk-ant-invalid-test-key"], ["gemini", "geminiKey", "AQ.invalid-test-key"]]) {
    await options.evaluate((s) => chrome.storage.local.set(s), { engine: "ai", aiProvider: provider, [field]: bad });
    const r = await scanInPopup("I know where you live.");
    console.log(`      ${provider} fallback note:`, r.note);
    check(/High concern/.test(r.text) && /on-device result instead/.test(r.text), `${provider}: bad key falls back to on-device result`);
    check(/key was rejected/.test(r.note ?? ""), `${provider}: request reached the API from the service worker (real 401, not a network error)`);
  }

  // ---- Real Gemini call through the extension (only if a key is available) ----
  if (process.env.GEMINI_API_KEY) {
    await options.evaluate((k) => chrome.storage.local.set({ engine: "ai", aiProvider: "gemini", geminiKey: k }), process.env.GEMINI_API_KEY);
    const r = await scanInPopup("Remember those pics from last summer? Your husband would love to see them. Venmo me $200");
    check(!r.note && /concern/i.test(r.text) && /Analysed by AI \(Gemini\)/.test(r.text), "real Gemini analysis works end-to-end (subtle sextortion caught)");
    await popup.screenshot({ path: `${shots}/popup-gemini.png` });
  } else {
    console.log("      (skipping live Gemini check: no GEMINI_API_KEY)");
  }
  await options.evaluate(() => chrome.storage.local.set({ engine: "local", geminiKey: "", claudeKey: "" }));

  // ---- Evidence locker ----
  await options.evaluate(() => chrome.storage.local.set({ evidenceEnabled: true }));
  await page.goto(`http://localhost:${PORT}/?scenario=amharic`);
  await page.waitForSelector("safeher-chip", { timeout: 20000 });
  await page.waitForFunction(() => document.querySelectorAll("safeher-chip").length >= 2, null, { timeout: 10000 });
  check(true, "Amharic threats detected");
  await page.locator("safeher-chip").last().locator("button").click();
  await page.evaluate(() => document.querySelector("safeher-root").shadowRoot.querySelector('[data-act="save"]').click());
  await page.waitForTimeout(500);
  const ev = await options.evaluate(() => chrome.storage.local.get("evidence"));
  check(ev.evidence?.length === 1 && ev.evidence[0].text.includes("ፎቶሽን"), "evidence saved only on click, stored locally");
  check(/^[0-9a-f]{64}$/.test(ev.evidence[0].fingerprint ?? ""), "evidence has a SHA-256 fingerprint");
  await page.evaluate(() => document.querySelector("safeher-root").shadowRoot.querySelector('[data-act="save"]')?.click());

  // ---- Automatic evidence for high-concern messages ----
  await options.evaluate(() => chrome.storage.local.set({ autoEvidence: true, evidence: [] }));
  await page.goto(`http://localhost:${PORT}/?scenario=stalker`);
  let ev2 = [];
  for (let t = Date.now(); Date.now() - t < 20000 && ev2.length < 2; await page.waitForTimeout(300)) {
    ev2 = (await options.evaluate(() => chrome.storage.local.get("evidence"))).evidence ?? [];
  }
  check(ev2.length >= 2 && ev2.every((e) => e.savedBy === "auto" && e.level === "high" && e.sender === "Dawit (new account)"),
    `high-concern messages saved automatically with sender (${ev2.length} saved)`);
  await options.evaluate(() => chrome.storage.local.set({ autoEvidence: false }));

  // ---- Turning the site off removes detection ----
  await options.evaluate(() => chrome.runtime.sendMessage({ type: "safeher:setSite", siteId: "demo", enabled: false }));
  const regs2 = await options.evaluate(() => chrome.scripting.getRegisteredContentScripts());
  check(regs2.length === 0, "disabling the site unregisters the content script");
} finally {
  await ctx.close();
  server.kill();
}

console.log(failed ? `\n${failed} check(s) failed` : "\nAll end-to-end checks passed");
process.exit(failed ? 1 : 0);
