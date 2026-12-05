// Checks "Report on WhatsApp" against pages shaped like WhatsApp Web: the
// open chat's header with its ⋮ Menu and profile button, the contact drawer,
// and the "Report …?" confirmation popup.
// These are imitations of WhatsApp's structure, not copies: WhatsApp changes
// its page often, so also try it on a real chat (see README, "Reporting").
// Usage: node test/whatsapp-report.test.mjs
import { chromium } from "playwright";
import { build } from "esbuild";

const bundle = (await build({
  stdin: {
    contents: `import { runRoutes } from "./src/content/reporter.js";
      import { PLATFORMS, reasonFor } from "./src/lib/reporting.js";
      window.__report = (el) => runRoutes(PLATFORMS.whatsapp.routes, el, reasonFor(["harassment"]), {
        onPoint: (b) => { b.style.outline = "3px solid #e0457b"; window.__pointed = b; } });`,
    resolveDir: process.cwd(), loader: "js",
  },
  bundle: true, format: "iife", write: false, logLevel: "silent",
})).outputFiles[0].text;

// menuReport: whether the ⋮ menu has "Report"; drawerReport: whether the
// profile drawer has "Report <name>"; dialogRole: whether the popup is marked role="dialog".
const page = ({ menuReport, drawerReport, dialogRole = true }) => `
<div id="app"><div id="main">
  <header>
    <div role="button" title="Profile details" tabindex="0" id="profile"><span dir="auto">Dawit (new account)</span><span>click here for contact info</span></div>
    <div><div role="button" tabindex="0" aria-label="Search"><span data-icon="search"></span></div>
      <button aria-label="Menu" id="menu"><span data-icon="more-refreshed"></span></button></div>
  </header>
  <div role="application">
    <div data-testid="msg-container"><span data-testid="selectable-text" class="selectable-text"><span id="msg">I know where you live</span></span></div>
  </div>
</div></div>
<script>
  window.__submitted = false;
  const app = document.getElementById("app");
  function popup() {
    const d = document.createElement("div");
    if (${dialogRole}) d.setAttribute("role", "dialog");
    d.innerHTML = '<h1>Report Dawit (new account)?</h1><p>The last 5 messages from this contact will be forwarded to WhatsApp.</p>' +
      '<label><input type="checkbox"> Block contact and delete chat</label>' +
      '<div><button id="cancel">Cancel</button><button id="confirm"><div>Report</div></button></div>';
    d.querySelector("#confirm").onclick = () => { window.__submitted = true; d.remove(); };
    d.querySelector("#cancel").onclick = () => d.remove();
    app.appendChild(d);
  }
  document.getElementById("menu").onclick = () => {
    const m = document.createElement("div");
    m.id = "dropdown";
    m.innerHTML = '<ul>' + ["Contact info", "Select messages", "Mute notifications", "Disappearing messages",
      ${menuReport} ? "Report" : null, "Block", "Clear chat", "Delete chat"].filter(Boolean)
      .map((t) => '<li role="button" tabindex="0"><div>' + t + '</div></li>').join("") + '</ul>';
    m.querySelectorAll("li").forEach((li) => li.onclick = () => { m.remove(); if (li.innerText === "Report") popup(); });
    app.appendChild(m);
  };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.getElementById("dropdown")?.remove(); });
  document.getElementById("profile").onclick = () => {
    const s = document.createElement("section");
    s.innerHTML = '<h2>Contact info</h2><div role="button" tabindex="0"><span>Add to favourites</span></div>' +
      '<div role="button" tabindex="0"><span>Block Dawit (new account)</span></div>' +
      (${drawerReport} ? '<div role="button" tabindex="0" id="drawerReport"><span>Report Dawit (new account)</span></div>' : "");
    s.querySelector("#drawerReport")?.addEventListener("click", popup);
    app.appendChild(s);
  };
</script>`;

const cases = [
  { label: "chat menu → Report → Report button highlighted", opts: { menuReport: true, drawerReport: true }, expect: { ok: true, route: 0 } },
  { label: "no Report in menu: contact profile route used instead", opts: { menuReport: false, drawerReport: true }, expect: { ok: true, route: 1 } },
  { label: "popup not marked as a dialog still works", opts: { menuReport: true, drawerReport: false, dialogRole: false }, expect: { ok: true, route: 0 } },
  { label: "no report option anywhere: reports failure (steps are shown instead)", opts: { menuReport: false, drawerReport: false }, expect: { ok: false } },
];

const browser = await chromium.launch();
let failed = 0;
for (const c of cases) {
  const tab = await browser.newPage();
  await tab.setContent(page(c.opts));
  await tab.addScriptTag({ content: bundle });
  const r = await tab.evaluate(async () => {
    const t0 = performance.now();
    const res = await window.__report(document.getElementById("msg"));
    return { ...res, ms: Math.round(performance.now() - t0), pointedId: window.__pointed?.id ?? null, submitted: window.__submitted };
  });
  const ok = r.ok === c.expect.ok && !r.submitted &&
    (!c.expect.ok || (r.route === c.expect.route && r.pointedId === "confirm" && r.confirm && r.pointed === "Report"));
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.label} (${r.ms} ms)${ok ? "" : `: ${JSON.stringify(r)}`}`);
  if (!ok) failed++;
  await tab.close();
}
// The user's own click is what sends the report.
const tab = await browser.newPage();
await tab.setContent(page({ menuReport: true, drawerReport: true }));
await tab.addScriptTag({ content: bundle });
await tab.evaluate(() => window.__report(document.getElementById("msg")));
await tab.click("#confirm");
const sent = await tab.evaluate(() => window.__submitted);
console.log(`${sent ? "PASS" : "FAIL"}  report is sent only when the user presses Report`);
if (!sent) failed++;

await browser.close();
console.log(failed ? `\n${failed} WhatsApp report check(s) failed` : "\nAll WhatsApp report checks passed");
process.exit(failed ? 1 : 0);
