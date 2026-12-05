// SafeHer service worker: routes analysis requests to the on-device or AI
// engine, and registers content scripts only on sites the user enabled.

import { analyzeLocal } from "./lib/detector.js";
import { analyzeWithAI, AIUnavailableError } from "./lib/ai.js";
import { getSettings, saveSettings, addEvidence, activeKey } from "./lib/settings.js";
import { SITES } from "./lib/sites.js";
import { buildCase, sendCase, casesConfigured } from "./lib/cases.js";

// Set at build time from SAFEHER_SUPABASE_URL / SAFEHER_SUPABASE_ANON_KEY.
const CASES = typeof __SAFEHER_CASES__ === "object" ? __SAFEHER_CASES__ : null;

const SCRIPT_ID = "safeher-auto";


// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

// In-memory only (cleared whenever Chrome stops the worker). Keyed by a hash
// so message text isn't kept as a map key.
const cache = new Map();
const CACHE_MAX = 300;

async function hash(s) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Simple concurrency limiter so a busy chat doesn't fire dozens of AI calls at once.
let active = 0;
const waiting = [];
async function limited(fn) {
  if (active >= 2) await new Promise((r) => waiting.push(r));
  active++;
  try { return await fn(); } finally { active--; waiting.shift()?.(); }
}

async function analyze({ text, context = [], source = "manual" }) {

  const settings = await getSettings();
  const ctx = settings.sendContext ? context : [];
  const local = analyzeLocal(text, ctx);

  const apiKey = activeKey(settings);
  const useAI = apiKey &&
    (source === "manual" || settings.aiScope === "all" || local.level !== "none");
  if (!useAI) return local;

  const key = await hash(JSON.stringify([settings.aiProvider, text, ctx]));
  if (cache.has(key)) return cache.get(key);

  try {
    const result = await limited(() => analyzeWithAI(text, ctx, { provider: settings.aiProvider, apiKey }));
    // Keep the on-device result alongside for transparency.
    result.localLevel = local.level;
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(key, result);
    return result;
  } catch (err) {
    const note = err instanceof AIUnavailableError ? err.message : "AI analysis failed.";
    return { ...local, aiError: `${note} Showing the on-device result instead.` };
  }
}

// ---------------------------------------------------------------------------
// Per-site content script registration
// ---------------------------------------------------------------------------

async function syncContentScripts() {
  const { enabledSites } = await getSettings();
  const granted = (await chrome.permissions.getAll()).origins ?? [];
  const matches = SITES.filter((s) => enabledSites.includes(s.id))
    .flatMap((s) => s.origins)
    .filter((o) => granted.includes(o));

  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
  if (matches.length) {
    await chrome.scripting.registerContentScripts([{
      id: SCRIPT_ID, matches, js: ["content.js"], runAt: "document_idle", persistAcrossSessions: true,
    }]);
  }
}

async function setSiteEnabled(siteId, enabled, tabId) {
  const settings = await getSettings();
  const set = new Set(settings.enabledSites);
  enabled ? set.add(siteId) : set.delete(siteId);
  await saveSettings({ enabledSites: [...set] });
  await syncContentScripts();
  if (tabId != null) {
    if (enabled) {
      await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] }).catch(() => {});
    } else {
      chrome.tabs.sendMessage(tabId, { type: "safeher:stop" }).catch(() => {});
    }
  }
}

// ---------------------------------------------------------------------------
// Badge: number of alerts on the current page
// ---------------------------------------------------------------------------

function setBadge(tabId, count, level) {
  chrome.action.setBadgeText({ tabId, text: count ? String(count) : "" });
  chrome.action.setBadgeBackgroundColor({ tabId, color: level === "high" ? "#c62845" : "#c77700" });
}

async function syncIncident(msg, result, pageUrl) {
  if (!pageUrl || !msg.text) return;

  const site = SITES.find(s =>
    s.origins.some(origin => {
      const base = origin.replace(/\*.*$/, "").replace(/\/$/, "");
      return pageUrl.startsWith(base);
    })
  );

  const payload = {
    platform: site?.name || new URL(pageUrl).hostname,
    category: result.categories?.map(c => c.label).join(", ") || "Other",
    severity: result.level === "high" ? "high" : "medium",
    status: "active"
  };

  const response = await fetch(
    "https://tgrefecolikzcktlpmow.supabase.co/functions/v1/safeher-report",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }
  );

  if (!response.ok) {
    throw new Error(`Incident sync failed: ${response.status}`);
  }

  console.log("[SafeHer] Incident synced to dashboard.");
}

// ---------------------------------------------------------------------------
// Messages from popup, options page and content scripts
// ---------------------------------------------------------------------------

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  console.log("[SafeHer] Message received:", msg?.type);
  const handlers = {
"safeher:analyze": async () => {
  const result = await analyze(msg);

  if (msg.source === "auto" && result?.level !== "none" && !result?.error) {
    syncIncident(msg, result, sender.tab?.url)
      .catch(error =>
        console.error("[SafeHer] Incident sync failed:", error.message)
      );
  }

  return result;
},
    "safeher:setSite": () => setSiteEnabled(msg.siteId, msg.enabled, msg.tabId).then(() => ({ ok: true })),
    "safeher:badge": () => { if (sender.tab) setBadge(sender.tab.id, msg.count, msg.level); return { ok: true }; },
    "safeher:saveEvidence": () => addEvidence(msg.item).then((r) => ({ ok: true, count: r.count, duplicate: r.duplicate, id: r.item.id })),
    // Opens the "Report & get help" page for one incident. The incident is
    // kept in session storage (memory only, cleared when the browser closes).
    "safeher:openHelp": async () => {
      const id = crypto.randomUUID();
      if (msg.incident) await chrome.storage.session.set({ [`incident:${id}`]: msg.incident });
      await chrome.tabs.create({ url: chrome.runtime.getURL(`help/help.html${msg.incident ? `?i=${id}` : ""}`) });
      return { ok: true };
    },
    "safeher:casesStatus": () => ({ configured: casesConfigured(CASES) }),
    "safeher:sendCase": async () => {
      let row;
      try { row = buildCase(msg.incident, msg.share); } catch (e) { return { ok: false, error: e.message }; }
      return sendCase(row, CASES);
    },
    "safeher:testKey": async () => {
      try {
        const r = await analyzeWithAI("Hi! See you at the library at 5?", [], { provider: msg.provider, apiKey: msg.apiKey });
        return { ok: true, model: r.model };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    },
    "safeher:openOptions": () => chrome.runtime.openOptionsPage().then(() => ({ ok: true })),
  };
  const handler = handlers[msg?.type];
  if (!handler) return false;
  Promise.resolve(handler()).then(sendResponse, (e) => sendResponse({ error: String(e?.message || e) }));
  return true; // async response
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await syncContentScripts();
  if (reason === "install") chrome.runtime.openOptionsPage();
});
chrome.runtime.onStartup.addListener(syncContentScripts);
chrome.permissions.onRemoved.addListener(syncContentScripts);
