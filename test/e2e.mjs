// End-to-end test: loads the built extension into Chromium, enables the demo
// site, plays scenarios and checks alerts.  Usage: npm run build && npm run e2e
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

if (existsSync(".env")) process.loadEnvFile(".env"); // optional GEMINI_API_KEY for the live check

const dist = path.resolve("dist");
const shots = path.resolve("test/screenshots");
mkdirSync(shots, { recursive: true });
const PORT = 8799;

const server = spawn(process.execPath, ["scripts/serve-demo.mjs"], { env: { ...process.env, PORT: String(PORT) }, stdio: "pipe" });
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
  check(/won't reply, block or report/.test(panelText), "panel states SafeHer never acts on the user's behalf");
  await page.screenshot({ path: `${shots}/demo-panel.png` });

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
