// Checks that each site's selectors find received messages and skip sent ones,
// using small copies of the sites' real page structure.  Usage: npm run test:sites
import { chromium } from "playwright";
import { SITES } from "../src/lib/sites.js";

// Same filtering as messageElements() in src/content/content.js.
function found(site) {
  return [...document.querySelectorAll(site.message)].filter((el) => {
    if (site.incoming && !el.closest(site.incoming)) return false;
    if (site.outgoing && el.closest(site.outgoing)) return false;
    return !el.querySelector(site.message);
  }).map((el) => el.innerText.trim());
}

// Structure copied from WhatsApp Web, December 2026 (class names shortened).
const waBubble = (text, sent) => `
  <div class="x1n2onr6" data-id="3A36B83CEAD0A237F341_x" tabindex="-1"><div role="row" tabindex="-1"><div><div class="x78zum5">
    <div class="focusable-list-item"><div data-testid="msg-container" class="x1liijdw"><div class="x1liijdw false false"><div><div>
      <div class="x9f619"><div class="copyable-text" data-pre-plain-text="[12:31] X: "><div class="x1n2onr6">
        <span class="selectable-text copyable-text" dir="ltr" data-testid="selectable-text"><span>${text}</span></span>
      </div></div></div>
      <div><span>12:31</span>${sent ? '<span aria-label=" Read " data-icon="msg-dblcheck"><svg></svg></span>' : ""}</div>
    </div></div></div></div></div>
  </div></div></div></div>`;

const cases = [
  {
    site: "whatsapp", label: "WhatsApp, current layout",
    html: `<div id="main">${waBubble("What happened", false)}${waBubble("Endate endemwedh", true)}${waBubble("I will kill you i know where you live", false)}</div>`,
    expect: ["What happened", "I will kill you i know where you live"],
  },
  {
    site: "whatsapp", label: "WhatsApp, older layout",
    html: `
      <div data-id="false_1@c.us_A" class="message-in"><div class="copyable-text" data-pre-plain-text="[1] X: "><span class="selectable-text copyable-text"><span>old in</span></span></div></div>
      <div data-id="true_1@c.us_B" class="message-out"><div class="copyable-text" data-pre-plain-text="[2] Me: "><span class="selectable-text copyable-text"><span>old out</span></span></div></div>`,
    expect: ["old in"],
  },
];

const browser = await chromium.launch();
const page = await browser.newPage();
let failed = 0;
for (const c of cases) {
  const site = SITES.find((s) => s.id === c.site);
  await page.setContent(c.html);
  const got = await page.evaluate(`(${found})(${JSON.stringify(site)})`);
  const ok = JSON.stringify(got) === JSON.stringify(c.expect);
  console.log(`${ok ? "PASS" : "FAIL"}  ${c.label}${ok ? "" : `: expected ${JSON.stringify(c.expect)}, got ${JSON.stringify(got)}`}`);
  if (!ok) failed++;
}
await browser.close();
console.log(failed ? `\n${failed} site check(s) failed` : "\nAll site selector checks passed");
process.exit(failed ? 1 : 0);
