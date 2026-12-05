// User settings, kept in chrome.storage.local on this device only.

export const DEFAULTS = {
  engine: "local",          // "local" (on-device only) | "ai" (AI provider, with the user's key)
  aiProvider: "gemini",     // "gemini" | "claude"
  geminiKey: "",
  claudeKey: "",
  aiScope: "all",           // auto-scan: "all" = AI reads every incoming message (best accuracy); "flagged" = AI double-checks only what the on-device screen flags (fewer requests)
  sendContext: true,        // include up to 5 earlier messages so the AI can see escalation
  enabledSites: [],         // site ids the user switched automatic detection on for
  minLevel: "concerning",   // lowest level that shows an alert: "concerning" | "high"
  coverHigh: true,          // cover high-concern messages until the user chooses to view them
  evidenceEnabled: false,   // show "Save as evidence" (saves only when clicked)
  autoEvidence: false,      // with the locker on: also save high-concern messages automatically
  onboarded: false,
};

export async function getSettings() {
  const stored = await chrome.storage.local.get(Object.keys(DEFAULTS));
  return { ...DEFAULTS, ...stored };
}

/** The key for the selected AI provider, or "" if AI is off or no key is set. */
export function activeKey(s) {
  if (s.engine !== "ai") return "";
  return (s.aiProvider === "claude" ? s.claudeKey : s.geminiKey) || "";
}

export const PROVIDER_LABELS = { gemini: "Gemini", claude: "Claude" };

export async function saveSettings(patch) {
  await chrome.storage.local.set(patch);
  return getSettings();
}

// ---- Evidence locker: kept on this device only ----

export async function getEvidence() {
  const { evidence = [] } = await chrome.storage.local.get("evidence");
  return evidence;
}

/** SHA-256 over the item's facts, so a later copy can be checked for changes. */
export async function fingerprint(item) {
  const facts = JSON.stringify([item.savedAt, item.site, item.url, item.sender ?? "", item.text]);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(facts));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Saves an item unless the same message from the same page is already saved.
 * Returns { count, item, duplicate }.
 */
let saving = Promise.resolve(); // saves run one at a time so none are lost
export function addEvidence(item) {
  const run = saving.then(() => addEvidenceNow(item));
  saving = run.catch(() => {});
  return run;
}

async function addEvidenceNow(item) {
  const evidence = await getEvidence();
  const same = evidence.find((e) => e.text === item.text && e.site === item.site && e.url === item.url);
  if (same) return { count: evidence.length, item: same, duplicate: true };
  const saved = { id: crypto.randomUUID(), savedAt: new Date().toISOString(), ...item };
  saved.fingerprint = await fingerprint(saved);
  evidence.unshift(saved);
  await chrome.storage.local.set({ evidence });
  return { count: evidence.length, item: saved, duplicate: false };
}

export async function deleteEvidence(id) {
  const evidence = (await getEvidence()).filter((e) => id && e.id !== id);
  await chrome.storage.local.set({ evidence });
  return evidence;
}
