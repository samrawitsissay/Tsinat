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

// ---- Evidence locker: only what the user explicitly saves ----

export async function getEvidence() {
  const { evidence = [] } = await chrome.storage.local.get("evidence");
  return evidence;
}

export async function addEvidence(item) {
  const evidence = await getEvidence();
  evidence.unshift({ id: crypto.randomUUID(), savedAt: new Date().toISOString(), ...item });
  await chrome.storage.local.set({ evidence });
  return evidence.length;
}

export async function deleteEvidence(id) {
  const evidence = (await getEvidence()).filter((e) => id && e.id !== id);
  await chrome.storage.local.set({ evidence });
  return evidence;
}
