// SafeHer content script. Injected only on sites the user enabled.
// Watches for incoming messages, sends their text to the SafeHer service
// worker for analysis, and shows alerts. It never replies or blocks, and it
// never changes the message itself (covering a message is a reversible visual
// effect only). Reporting happens only when the user presses "Report": SafeHer
// then opens the platform's own report menu, and the user submits.

import { siteForHost } from "../lib/sites.js";
import { CATEGORIES, LEVELS } from "../lib/categories.js";
import { reportPlan, PLATFORMS } from "../lib/reporting.js";
import { runRoutes, highlight } from "./reporter.js";

function main() {
  if (window.__safeher) return; // already running in this tab
  const site = siteForHost(location.hostname);
  if (!site) return;

  const state = {
    seen: new WeakMap(),      // element -> text analysed
    alerts: new Map(),        // element -> { result, chip }
    observer: null,
    timer: null,
    badgeKey: null,           // last badge sent, to avoid repeats
    settings: { minLevel: "concerning", coverHigh: true, evidenceEnabled: false, autoEvidence: false },
    autoSaved: new WeakSet(), // messages already auto-saved as evidence
  };
  window.__safeher = state;

  const RANK = { none: 0, concerning: 1, high: 2 };

  // Troubleshooting: run  localStorage.safeherDebug = "1"  in the page's
  // console and reload to see each step SafeHer takes. Off by default.
  const DEBUG = (() => { try { return localStorage.getItem("safeherDebug") === "1"; } catch { return false; } })();
  const log = (...a) => { if (DEBUG) console.log("[SafeHer]", ...a); };

  // ---------------------------------------------------------------------
  // UI root (Shadow DOM so the site's CSS can't interfere)
  // ---------------------------------------------------------------------

  const host = document.createElement("safeher-root");
  host.style.cssText = "all: initial; position: fixed; z-index: 2147483647; top: 0; left: 0; width: 0; height: 0;";
  const shadow = host.attachShadow({ mode: "open" });
  shadow.innerHTML = `<style>${PANEL_CSS}</style><div id="toast" hidden></div><aside id="panel" hidden></aside>`;
  document.documentElement.appendChild(host);
  const panel = shadow.getElementById("panel");
  const toast = shadow.getElementById("toast");

  // ---------------------------------------------------------------------
  // Scanning
  // ---------------------------------------------------------------------

  function messageElements() {
    return [...document.querySelectorAll(site.message)].filter((el) => {
if (site.incoming && !el.closest(site.incoming)) return false;
if (site.outgoing && el.closest(site.outgoing)) return false;

// Instagram: only scan incoming message bubbles.
if (
  site.id === "instagram" &&
  getComputedStyle(el.parentElement).flexDirection !== "row"
) return false;

return !el.querySelector(site.message);
    });
  }

  const textOf = (el) => (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();

  // Who sent a message, best effort (see `sender` in lib/sites.js).
  function senderOf(el) {
    const rule = site.sender;
    if (!rule) return null;
    try {
      let node = null;
      if (rule.page) node = document.querySelector(rule.page);
      else {
        const box = el.closest(rule.closest);
        if (box && rule.attr) return box.getAttribute(rule.attr) || null;
        node = box && rule.find ? box.querySelector(rule.find) : null;
      }
      const name = node ? textOf(node) : "";
      return name ? name.slice(0, 200) : null;
    } catch { return null; }
  }

  // Everything known about one flagged message, for evidence and reports.
  function incidentFor(el, result) {
    return {
      text: textOf(el), sender: senderOf(el), site: site.name, siteId: site.id, url: location.href,
      level: result.level, categories: result.categories.map((c) => c.id),
      categoryLabels: result.categories.map((c) => c.label), explanation: result.explanation,
      detectedAt: new Date().toISOString(),
    };
  }

  function evidenceItem(inc, how) {
    return { site: inc.site, url: inc.url, text: inc.text, sender: inc.sender, level: inc.level,
             categories: inc.categoryLabels, explanation: inc.explanation, detectedAt: inc.detectedAt, savedBy: how };
  }

  async function scan() {
    const els = messageElements();
    const recent = els.slice(-40); // on first load, only the latest messages
    log(`scan: ${els.length} received messages on the page`);
    for (const el of recent) {
      const text = textOf(el);
      if (text.length < 3 || state.seen.get(el) === text) continue;
      state.seen.set(el, text);
      const idx = els.indexOf(el);
      const context = els.slice(Math.max(0, idx - 5), idx).map(textOf).filter(Boolean);
      analyse(el, text, context);
    }
  }

  async function analyse(el, text, context) {
    let result;
    try {
      result = await chrome.runtime.sendMessage({ type: "safeher:analyze", text, context, source: "auto" });
    } catch (e) {
      // Usually: the extension was reloaded or updated and this copy is orphaned.
      console.warn("[SafeHer] can't reach the extension. Reload this page to start the current version.", e?.message ?? e);
      return;
    }
    log(`"${text.slice(0, 40)}" -> ${result?.level ?? "no result"}${result?.error ? ` (error: ${result.error})` : ""}`);
    if (!result || result.error || state.seen.get(el) !== text) return;
    if (RANK[result.level] >= RANK[state.settings.minLevel]) {
      try { mark(el, result); log("  alert shown"); } catch (e) { console.warn("[SafeHer] couldn't show the alert:", e); }
    } else unmark(el);
  }

  // Scan at most 350 ms after the first change. Don't restart the wait on every
  // change: sites like WhatsApp change the page constantly, so a wait that
  // restarts would never end and messages would never be checked.
  function schedule() {
    if (state.timer) return;
    state.timer = setTimeout(() => { state.timer = null; scan(); reattachChips(); }, 350);
  }

  // ---------------------------------------------------------------------
  // Inline alert chip next to a flagged message
  // ---------------------------------------------------------------------

  function mark(el, result) {
    unmark(el);
    const chip = document.createElement("safeher-chip");
    const chipShadow = chip.attachShadow({ mode: "open" });
    const lvl = LEVELS[result.level];
    const cats = result.categories.slice(0, 2).map((c) => CATEGORIES[c.id]?.label).filter(Boolean).join(" · ");
    chipShadow.innerHTML = `<style>${CHIP_CSS}</style>
      <button class="chip ${result.level}" title="SafeHer: ${lvl.label}. Click for details.">
        <span class="dot"></span><b>${lvl.short}</b>${cats ? `<span class="cats">${escapeHtml(cats)}</span>` : ""}<span class="more">Details</span>
      </button>`;
    chipShadow.querySelector("button").addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      openPanel(el, result);
    });
    chip.style.cssText = "display:block; margin:4px 0 2px;";
    el.after(chip);

    if (result.level === "high" && state.settings.coverHigh) cover(el, true);
    el.setAttribute("data-safeher-level", result.level);
    state.alerts.set(el, { result, chip });
    updateBadge();
    if (result.level === "high") showToast(result);
    if (result.level === "high" && state.settings.evidenceEnabled && state.settings.autoEvidence && !state.autoSaved.has(el)) {
      state.autoSaved.add(el);
      chrome.runtime.sendMessage({ type: "safeher:saveEvidence", item: evidenceItem(incidentFor(el, result), "auto") })
        .then((r) => log("auto-saved as evidence", r)).catch(() => {});
    }
  }

  function unmark(el) {
    const a = state.alerts.get(el);
    if (!a) return;
    a.chip.remove();
    cover(el, false);
    el.removeAttribute("data-safeher-level");
    state.alerts.delete(el);
    updateBadge();
  }

  // Sites that re-render can drop our chip; put it back.
  function reattachChips() {
    for (const [el, a] of state.alerts) {
      if (!el.isConnected) { state.alerts.delete(el); continue; }
      if (!a.chip.isConnected) el.after(a.chip);
    }
    updateBadge();
  }

  function cover(el, on) {
    if (on) {
      el.style.filter = "blur(7px)";
      el.style.userSelect = "none";
      el.dataset.safeherCovered = "1";
    } else {
      el.style.filter = "";
      el.style.userSelect = "";
      delete el.dataset.safeherCovered;
    }
  }

  function updateBadge() {
    const levels = [...state.alerts.values()].map((a) => a.result.level);
    const key = levels.join();
    if (key === state.badgeKey) return; // unchanged: skip, this runs on every scan
    state.badgeKey = key;
    chrome.runtime.sendMessage({
      type: "safeher:badge", count: levels.length, level: levels.includes("high") ? "high" : "concerning",
    }).catch(() => {});
  }

  // ---------------------------------------------------------------------
  // Toast (one gentle heads-up for high-concern messages)
  // ---------------------------------------------------------------------

  let toastTimer;
  function showToast(result) {
    const cats = result.categories.map((c) => c.label).slice(0, 2).join(", ");
    showStatus("SafeHer noticed a message that may be harmful", cats || "High concern", 8000);
  }

  function showStatus(title, body, ms = 8000) {
    toast.innerHTML = `<div class="toast-body"><b>${escapeHtml(title)}</b><span>${escapeHtml(body)}</span></div><button class="x" aria-label="Dismiss">✕</button>`;
    toast.hidden = false;
    toast.querySelector(".x").onclick = () => (toast.hidden = true);
    clearTimeout(toastTimer);
    if (ms) toastTimer = setTimeout(() => (toast.hidden = true), ms);
  }

  // ---------------------------------------------------------------------
  // Detail panel
  // ---------------------------------------------------------------------

  function openPanel(el, result, opts = {}) {
    const lvl = LEVELS[result.level];
    const plan = reportPlan(site.id, result.categories.map((c) => c.id));
    const covered = el.dataset.safeherCovered === "1";
    const engine = result.engine === "ai" ? `Analysed by AI (${result.provider === "claude" ? "Claude" : "Gemini"}, ${result.model})` : "Analysed on this device. Nothing was sent online.";
    panel.innerHTML = `
      <header class="${result.level}">
        <div class="brand">🛡️ SafeHer</div>
        <button class="close" aria-label="Close">✕</button>
        <div class="level">${lvl.label}</div>
      </header>
      <section>
        ${result.categories.length ? `<div class="tags">${result.categories.map((c) =>
          `<span class="tag" title="${escapeHtml(CATEGORIES[c.id].description)}">${CATEGORIES[c.id].icon} ${escapeHtml(c.label)}</span>`).join("")}</div>` : ""}
        <h3>Why this was flagged</h3>
        <p>${escapeHtml(result.explanation)}</p>
        ${result.suggestions.length ? `<h3>Things you could do</h3><ul>${result.suggestions.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>` : ""}
        <div class="report">
          <h3>${plan ? "Report this" : "Get help"}</h3>
          ${plan && opts.failed ? `<p class="warn">SafeHer couldn't open ${escapeHtml(plan.platform)}'s report screen automatically (the page may have changed). You can do it yourself in a few taps:</p>` : ""}
          <div class="actions">
            ${plan ? `<button data-act="report" class="report-btn">Report on ${escapeHtml(plan.platform)}</button>` : ""}
            <button data-act="help" class="ghost">${plan ? "More help &amp; options" : "Report &amp; get help"}</button>
          </div>
          ${plan ? `<ol class="steps" ${opts.failed || opts.showSteps ? "" : "hidden"}>${plan.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>` : ""}
        </div>
        <p class="note">SafeHer never replies, blocks or reports on its own. Reports only happen when you press Report, and you choose the reason and submit.</p>
        ${result.aiError ? `<p class="warn">${escapeHtml(result.aiError)}</p>` : ""}
        <div class="actions">
          ${covered ? `<button data-act="reveal">Show message</button>` : ""}
          ${state.settings.evidenceEnabled ? `<button data-act="save">Save as evidence</button>` : ""}
          <button data-act="dismiss" class="ghost">Not harmful, dismiss</button>
        </div>
        <p class="engine">${engine}</p>
      </section>`;
    panel.hidden = false;
    toast.hidden = true;
    panel.querySelector(".close").onclick = () => (panel.hidden = true);
    panel.querySelectorAll("[data-act]").forEach((b) => (b.onclick = async () => {
      const act = b.dataset.act;
      if (act === "reveal") { cover(el, false); b.remove(); }
      if (act === "dismiss") { unmark(el); panel.hidden = true; }
      if (act === "save") {
        const r = await chrome.runtime.sendMessage({ type: "safeher:saveEvidence", item: evidenceItem(incidentFor(el, result), "click") });
        b.textContent = r?.ok ? (r.duplicate ? "Already saved ✓" : "Saved ✓ (on this device)") : "Couldn't save";
        b.disabled = true;
      }
      if (act === "help") {
        chrome.runtime.sendMessage({ type: "safeher:openHelp", incident: incidentFor(el, result) }).catch(() => {});
      }
      if (act === "report") reportMessage(el, result, plan, b);
    }));
  }

  async function reportMessage(el, result, plan, button) {
    const inc = incidentFor(el, result);
    // Keep a copy: messages often disappear once an account is reported. The
    // copy is taken now (the text is read here) and saved alongside, so it
    // doesn't hold up opening the report screen.
    if (state.settings.evidenceEnabled) {
      chrome.runtime.sendMessage({ type: "safeher:saveEvidence", item: evidenceItem(inc, "before-report") }).catch(() => {});
    }
    if (!plan.canAuto) {
      panel.querySelector(".steps").hidden = false;
      button.textContent = `Steps to report on ${plan.platform} ↓`;
      return;
    }
    panel.hidden = true;
    log(`report: trying ${PLATFORMS[site.id].routes.length} route(s) on ${plan.platform}`);
    showStatus(`Opening ${plan.platform}'s report menu…`, "Please don't click anything for a moment.", 0);
    const r = await runRoutes(PLATFORMS[site.id].routes, el, plan.reason, {
      onPoint: (option) => highlight(option),
    }).catch((e) => { log("report error", e); return { ok: false }; });
    log("report result", r);
    if (!r.ok) {
      toast.hidden = true;
      openPanel(el, result, { failed: true });
      return;
    }
    if (r.confirm) {
      showStatus(`Press “${r.pointed}” to send the report`,
        `SafeHer opened ${plan.platform}'s report screen and highlighted the button. ${plan.confirm ?? ""} SafeHer doesn't press it for you.`, 30000);
      return;
    }
    showStatus(
      r.pointed ? `Choose “${r.pointed}” to continue` : `Choose “${plan.reason.label}” or the closest reason`,
      `SafeHer opened ${plan.platform}'s report menu${r.pointed ? " and highlighted the reason that fits" : ""}. You choose and submit: SafeHer doesn't submit for you.`,
      20000,
    );
  }

  document.addEventListener("keydown", (e) => { if (e.key === "Escape") panel.hidden = true; });

  // ---------------------------------------------------------------------
  // Start / stop
  // ---------------------------------------------------------------------

  async function start() {
    const s = await chrome.storage.local.get(["minLevel", "coverHigh", "evidenceEnabled", "autoEvidence"]);
    Object.assign(state.settings, Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined)));
    state.observer = new MutationObserver(schedule);
    state.observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    console.info(`[SafeHer] watching ${site.name} for harmful messages (build ${__SAFEHER_BUILD__})`);
    log("settings:", state.settings);
    scan();
  }

  function stop() {
    state.observer?.disconnect();
    for (const el of [...state.alerts.keys()]) unmark(el);
    host.remove();
    delete window.__safeher;
  }

  chrome.storage.onChanged.addListener((changes) => {
    for (const k of ["minLevel", "coverHigh", "evidenceEnabled", "autoEvidence"]) if (changes[k]) state.settings[k] = changes[k].newValue;
  });
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "safeher:stop") stop();
    // The popup asks this so it can show whether detection is finding messages.
    if (msg?.type === "safeher:status") sendResponse({ found: messageElements().length, flagged: state.alerts.size });
  });

  start();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

var CHIP_CSS = `
  .chip { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px 3px 8px;
    border-radius: 999px; font: 600 12px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: #fff;
    box-shadow: 0 1px 3px rgba(0,0,0,.18); max-width: 100%; }
  .chip.high { background: #c62845; } .chip.concerning { background: #b86e00; }
  .chip:focus-visible { outline: 2px solid #5b2a86; outline-offset: 2px; }
  .dot { width: 8px; height: 8px; border-radius: 50%; background: #fff; opacity: .9; flex: none; }
  .cats { font-weight: 500; opacity: .95; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .more { font-weight: 500; text-decoration: underline; opacity: .9; }
`;

var PANEL_CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; }
  #panel { position: fixed; top: 16px; right: 16px; width: 360px; max-height: calc(100vh - 32px); overflow: auto;
    background: #fff; color: #1f1a24; border-radius: 16px; box-shadow: 0 12px 40px rgba(30, 10, 50, .28);
    font: 14px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  header { padding: 14px 18px 16px; color: #fff; border-radius: 16px 16px 0 0; position: relative; }
  header.high { background: linear-gradient(135deg, #c62845, #8e1b4f); }
  header.concerning { background: linear-gradient(135deg, #c77700, #a3501a); }
  header.none { background: linear-gradient(135deg, #2e7d5b, #1f5f6b); }
  .brand { font-weight: 600; font-size: 13px; opacity: .9; }
  .level { font-size: 20px; font-weight: 700; margin-top: 4px; }
  .close { all: unset; cursor: pointer; position: absolute; top: 10px; right: 14px; font-size: 16px; padding: 4px; }
  section { padding: 14px 18px 16px; }
  h3 { font-size: 13px; text-transform: uppercase; letter-spacing: .04em; color: #5b2a86; margin: 14px 0 6px; }
  p { margin: 0 0 8px; } ul { margin: 0; padding-left: 18px; } li { margin-bottom: 5px; }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; }
  .tag { background: #f3ecf9; color: #4a2370; border-radius: 999px; padding: 3px 10px; font-size: 12px; font-weight: 600; }
  .note { margin-top: 12px; font-size: 12px; color: #6b6275; background: #f7f5f9; padding: 8px 10px; border-radius: 8px; }
  .warn { font-size: 12px; color: #8a4b00; background: #fff4e0; padding: 8px 10px; border-radius: 8px; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .actions button { all: unset; cursor: pointer; background: #5b2a86; color: #fff; padding: 7px 12px; border-radius: 8px; font-weight: 600; font-size: 13px; }
  .actions button.ghost { background: #efe9f4; color: #4a2370; }
  .actions button:disabled { opacity: .7; cursor: default; }
  .actions button:focus-visible, .close:focus-visible { outline: 2px solid #5b2a86; outline-offset: 2px; }
  .report { margin-top: 14px; padding-top: 2px; border-top: 1px solid #efe9f4; }
  .actions button.report-btn { background: #c62845; }
  .steps { margin: 10px 0 0; padding-left: 20px; font-size: 13px; } .steps[hidden] { display: none; }
  .engine { font-size: 11px; color: #8a8094; margin: 12px 0 0; }
  #toast { position: fixed; bottom: 20px; right: 20px; width: 330px; display: flex; gap: 10px; align-items: flex-start;
    background: #2a1640; color: #fff; padding: 12px 14px; border-radius: 12px; box-shadow: 0 8px 30px rgba(0,0,0,.3);
    font: 13px/1.45 system-ui, -apple-system, "Segoe UI", sans-serif; border-left: 4px solid #e0457b; }
  #toast[hidden], #panel[hidden] { display: none; }
  .toast-body { display: flex; flex-direction: column; gap: 2px; flex: 1; } .toast-body span { opacity: .8; }
  .x { all: unset; cursor: pointer; opacity: .8; }
`;
main();
