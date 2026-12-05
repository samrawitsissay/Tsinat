import { SITES } from "../lib/sites.js";
import { getSettings, saveSettings, getEvidence, deleteEvidence } from "../lib/settings.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function init() {
  const s = await getSettings();
  $("version").textContent = "v" + chrome.runtime.getManifest().version;

  // ---- Engine ----
  for (const r of document.querySelectorAll('input[name="engine"]')) {
    r.checked = r.value === s.engine;
    r.onchange = async () => {
      await saveSettings({ engine: r.value });
      $("aiBox").hidden = r.value !== "ai";
    };
  }
  $("aiBox").hidden = s.engine !== "ai";
  $("aiProvider").value = s.aiProvider;
  $("aiProvider").onchange = async (e) => { await saveSettings({ aiProvider: e.target.value }); showProvider(await getSettings()); };
  showProvider(s);
  $("aiScope").value = s.aiScope;
  $("aiScope").onchange = (e) => saveSettings({ aiScope: e.target.value });
  $("sendContext").checked = s.sendContext;
  $("sendContext").onchange = (e) => saveSettings({ sendContext: e.target.checked });
  $("testKey").onclick = testKey;

  // ---- Alerts ----
  $("minLevel").value = s.minLevel;
  $("minLevel").onchange = (e) => saveSettings({ minLevel: e.target.value });
  $("coverHigh").checked = s.coverHigh;
  $("coverHigh").onchange = (e) => saveSettings({ coverHigh: e.target.checked });

  // ---- Evidence ----
  $("evidenceEnabled").checked = s.evidenceEnabled;
  $("evidenceEnabled").onchange = (e) => { saveSettings({ evidenceEnabled: e.target.checked }); $("autoEvidence").disabled = !e.target.checked; };
  $("autoEvidence").checked = s.autoEvidence;
  $("autoEvidence").disabled = !s.evidenceEnabled;
  $("autoEvidence").onchange = (e) => saveSettings({ autoEvidence: e.target.checked });
  $("openHelp").onclick = () => chrome.runtime.sendMessage({ type: "safeher:openHelp" });
  $("exportEv").onclick = exportEvidence;
  $("printEv").onclick = printEvidence;
  $("clearEv").onclick = async () => {
    if (!confirm("Delete all saved evidence from this device? This can't be undone.")) return;
    await chrome.storage.local.set({ evidence: [] });
    renderEvidence();
  };

  await renderSites();
  await renderEvidence();
  if (!s.onboarded) saveSettings({ onboarded: true });
}

const PROVIDER_UI = {
  gemini: {
    label: "Google Gemini API key", placeholder: "Paste your key from aistudio.google.com", field: "geminiKey",
    help: "Stored only in this browser. Get a free key at aistudio.google.com.",
    note: "Uses Gemini 3.1 Flash Lite, and Gemma 4 if Flash Lite is busy. Note: on Google's free tier, Google may use the text you send to improve its products. Use a paid key if you need that turned off.",
  },
  claude: {
    label: "Anthropic API key", placeholder: "sk-ant-…", field: "claudeKey",
    help: "Stored only in this browser. Get a key at console.anthropic.com.",
    note: "Uses Claude Opus 5.5.",
  },
};

function showProvider(s) {
  const ui = PROVIDER_UI[s.aiProvider] ?? PROVIDER_UI.gemini;
  $("keyLabel").textContent = ui.label;
  $("apiKey").placeholder = ui.placeholder;
  $("apiKey").value = s[ui.field] || "";
  $("keyStatus").textContent = ui.help;
  $("keyStatus").className = "small";
  $("providerNote").textContent = ui.note;
}

async function testKey() {
  const provider = $("aiProvider").value;
  const apiKey = $("apiKey").value.trim();
  const status = $("keyStatus");
  await saveSettings({ [PROVIDER_UI[provider].field]: apiKey });
  if (!apiKey) { status.textContent = "Key removed. SafeHer will use on-device analysis."; status.className = "small"; return; }
  status.textContent = "Testing…"; status.className = "small";
  const r = await chrome.runtime.sendMessage({ type: "safeher:testKey", provider, apiKey });
  status.textContent = r?.ok ? `✓ Saved and working (${r.model}).` : `✗ ${r?.error || "Test failed"} The key was saved anyway; you can fix it later.`;
  status.className = "small " + (r?.ok ? "ok" : "err");
}

async function renderSites() {
  const s = await getSettings();
  const granted = (await chrome.permissions.getAll()).origins ?? [];
  $("sites").innerHTML = "";
  for (const site of SITES) {
    const on = s.enabledSites.includes(site.id) && site.origins.every((o) => granted.includes(o));
    const row = document.createElement("div");
    row.className = "site";
    row.innerHTML = `<div><b>${esc(site.name)}</b><span class="badge ${site.status}">${site.status === "tested" ? "Tested" : "Beta"}</span>
      <div class="small">${esc(site.hosts[0])}</div></div>
      <label class="switch"><input type="checkbox" ${on ? "checked" : ""} aria-label="Automatic detection on ${esc(site.name)}"><span></span></label>`;
    row.querySelector("input").onchange = async (e) => {
      const enabled = e.target.checked;
      if (enabled && !(await chrome.permissions.request({ origins: site.origins }))) { e.target.checked = false; return; }
      if (!enabled) await chrome.permissions.remove({ origins: site.origins }).catch(() => {});
      await chrome.runtime.sendMessage({ type: "safeher:setSite", siteId: site.id, enabled });
    };
    $("sites").appendChild(row);
  }
}

async function renderEvidence() {
  const items = await getEvidence();
  const box = $("evidence");
  if (!items.length) { box.innerHTML = `<p class="small">No saved evidence.</p>`; return; }
  box.innerHTML = items.map((e) => `
    <div class="ev">
      <div class="meta"><span>${esc(new Date(e.savedAt).toLocaleString())} · ${esc(e.site)}${e.sender ? ` · from <b>${esc(e.sender)}</b>` : ""} · <b>${esc(e.level)}</b> · ${esc((e.categories || []).join(", "))}${e.savedBy === "auto" ? " · saved automatically" : ""}</span>
        <button class="del" data-id="${esc(e.id)}">Delete</button></div>
      <blockquote>${esc(e.text)}</blockquote>
      <div class="small">${esc(e.url)}</div>
    </div>`).join("");
  box.querySelectorAll(".del").forEach((b) => (b.onclick = async () => { await deleteEvidence(b.dataset.id); renderEvidence(); }));
}

async function exportEvidence() {
  const items = await getEvidence();
  const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), tool: "SafeHer", items }, null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `safeher-evidence-${Date.now()}.json` });
  a.click();
  URL.revokeObjectURL(a.href);
}

async function printEvidence() {
  const items = await getEvidence();
  const w = window.open("", "_blank");
  w.document.write(`<title>SafeHer evidence</title><style>body{font:14px system-ui;margin:30px}div{border-bottom:1px solid #ccc;padding:10px 0}q{display:block;margin:6px 0;white-space:pre-wrap}code{font-size:10px;word-break:break-all;color:#555}</style>
    <h1>SafeHer evidence log</h1><p>Exported ${esc(new Date().toLocaleString())}. ${items.length} item(s). Each record was saved on the owner's own device at the time shown. The fingerprint (SHA-256) can be recomputed from the exported JSON to show the record was not changed after saving.</p>` +
    items.map((e) => `<div><b>Saved ${esc(new Date(e.savedAt).toLocaleString())}</b> · ${esc(e.site)} · ${esc(e.level)} · ${esc((e.categories || []).join(", "))}
      ${e.sender ? `<br>Sent by: <b>${esc(e.sender)}</b>` : ""}<q>${esc(e.text)}</q><small>${esc(e.url)}</small><br><small>${esc(e.explanation)}</small>
      ${e.fingerprint ? `<br><code>Fingerprint: ${esc(e.fingerprint)}</code>` : ""}</div>`).join(""));
  w.document.close();
  w.print();
}

init();
