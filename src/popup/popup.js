import { siteForUrl } from "../lib/sites.js";
import { CATEGORIES, LEVELS } from "../lib/categories.js";
import { getSettings, getEvidence, activeKey, PROVIDER_LABELS } from "../lib/settings.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let currentSite = null; // the site in the active tab, if SafeHer supports it
let currentUrl = null;

async function init() {
  const settings = await getSettings();
  const ai = activeKey(settings) ? PROVIDER_LABELS[settings.aiProvider] : null;
  $("engine").textContent = ai ? `✨ AI analysis (${ai})` : "🔒 On-device analysis";
  $("privacy").textContent = ai
    ? `🔒 Text is sent to ${ai} only for analysis. SafeHer stores nothing.`
    : "🔒 Analysed on this device. Nothing is stored.";

  if (settings.evidenceEnabled && (await getEvidence()).length) $("evidenceLink").hidden = false;
  $("evidenceLink").onclick = (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); };
  $("settings").onclick = () => chrome.runtime.openOptionsPage();

  // ---- Current site status ----
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const site = tab?.url ? siteForUrl(tab.url) : null;
  currentSite = site;
  currentUrl = site ? tab.url : null;
  $("helpLink").onclick = (e) => { e.preventDefault(); chrome.runtime.sendMessage({ type: "safeher:openHelp" }); window.close(); };
  if (!site) {
    $("siteName").textContent = tab?.url ? new URL(tab.url).hostname || "This page" : "This page";
    $("siteStatus").textContent = "Automatic detection isn't available here. Paste messages below to check them.";
  } else {
    const on = settings.enabledSites.includes(site.id);
    $("siteName").innerHTML = `${esc(site.name)} <span class="badge ${site.status}">${site.status === "tested" ? "Tested" : "Beta"}</span>`;
    const describe = async (enabled) => {
      if (!enabled) { $("siteStatus").textContent = "Turn on to check incoming messages automatically."; return; }
      $("siteStatus").textContent = "Automatic detection is on for this site.";
      const status = await chrome.tabs.sendMessage(tab.id, { type: "safeher:status" }).catch(() => null);
      if (!status) {
        $("siteStatus").textContent = "Automatic detection is on. Reload this tab to start it.";
      } else if (status.found === 0) {
        $("siteStatus").textContent = "On, but no received messages found on this page. Open a chat. " +
          "If it still finds none, this site's layout has changed: paste messages below instead.";
      } else {
        $("siteStatus").textContent = `Watching ${status.found} received message${status.found === 1 ? "" : "s"}` +
          (status.flagged ? `, ${status.flagged} flagged.` : ". Nothing flagged.");
      }
    };
    describe(on);
    $("siteSwitchWrap").hidden = false;
    $("siteSwitch").checked = on;
    $("siteSwitch").onchange = async (e) => {
      const enabled = e.target.checked;
      if (enabled) {
        // Ask Chrome for access to this site only. The user can revoke it any time.
        const granted = await chrome.permissions.request({ origins: site.origins });
        if (!granted) { e.target.checked = false; return; }
      }
      await chrome.runtime.sendMessage({ type: "safeher:setSite", siteId: site.id, enabled, tabId: tab.id });
      setTimeout(() => describe(enabled), 500); // give the content script a moment to start
    };
  }

  // ---- Manual scanner ----
  $("analyze").onclick = analyze;
  $("msg").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) analyze(); });
  $("msg").focus();
}

async function analyze() {
  const text = $("msg").value.trim();
  if (!text) { $("msg").focus(); return; }
  const context = $("ctx").value.split("\n").map((s) => s.trim()).filter(Boolean);
  const btn = $("analyze");
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>Analyzing…';
  try {
    const result = await chrome.runtime.sendMessage({ type: "safeher:analyze", text, context, source: "manual" });
    render(result, text);
  } catch (e) {
    render({ error: String(e?.message || e) });
  } finally {
    btn.disabled = false;
    btn.textContent = "Analyze";
  }
}

function render(r, text) {
  const el = $("result");
  el.hidden = false;
  if (!r || r.error) {
    el.innerHTML = `<p class="warn">Something went wrong: ${esc(r?.error || "no response")}</p>`;
    return;
  }
  const lvl = LEVELS[r.level];
  const icon = r.level === "high" ? "⚠️" : r.level === "concerning" ? "⚠" : "✓";
  el.innerHTML = `
    <div class="verdict ${r.level}"><span>${icon}</span><b>${lvl.label}</b>
      ${r.level === "none" ? "" : `<span class="meter">${r.level === "high" ? "Strong signs" : "Some signs"}</span>`}</div>
    ${r.categories.length ? `<div class="tags">${r.categories.map((c) =>
      `<span class="tag" title="${esc(CATEGORIES[c.id].description)}">${CATEGORIES[c.id].icon} ${esc(c.label)}</span>`).join("")}</div>` : ""}
    <h4>${r.level === "none" ? "Result" : "Why"}</h4>
    <p>${esc(r.explanation)}</p>
    ${r.suggestions.length ? `<h4>Things you could do</h4><ul>${r.suggestions.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
    ${r.aiError ? `<p class="warn">${esc(r.aiError)}</p>` : ""}
    ${r.level === "none" ? "" : `<div class="row"><button id="reportHelp" class="primary">Report &amp; get help</button></div>`}
    <p class="small" style="margin-top:10px">${r.engine === "ai" ? `Analysed by AI (${PROVIDER_LABELS[r.provider] ?? "AI"}). ` : "Analysed on this device. "}SafeHer never replies, blocks or reports on its own.</p>`;
  const btn = $("reportHelp");
  if (btn) btn.onclick = async () => {
    const incident = {
      text, sender: null, site: currentSite?.name ?? null, siteId: currentSite?.id ?? null, url: currentUrl,
      level: r.level, categories: r.categories.map((c) => c.id), categoryLabels: r.categories.map((c) => c.label),
      explanation: r.explanation, detectedAt: new Date().toISOString(),
    };
    await chrome.runtime.sendMessage({ type: "safeher:openHelp", incident });
    window.close();
  };
}

init();
