// "Get help from Tsinat": sends a case the user chose to share to the Tsinat
// support dashboard (Supabase). Only called after the user reviews exactly
// what will be sent and ticks the consent box.
//
// The extension only ever INSERTS. Row-level security (supabase/schema.sql)
// stops it, and anyone else with the public key, from reading cases back:
// only Tsinat staff accounts listed in the `staff` table can read them.
//
// Configured at build time from SAFEHER_SUPABASE_URL and
// SAFEHER_SUPABASE_ANON_KEY (see README). Without them the feature says it
// isn't set up yet and sends nothing.

export const LIMITS = { message: 4000, explanation: 1000, sender: 200, url: 1000, contact: 200, note: 1000 };

export const CONTACT_METHODS = ["none", "phone", "telegram", "whatsapp", "email"];
export const LANGUAGES = ["Amharic", "Afaan Oromo", "Tigrinya", "Somali", "English", "Other"];

const clip = (s, n) => (s == null ? null : String(s).trim().slice(0, n) || null);

/** Short reference the user can quote to Tsinat (no 0/O/1/I to avoid misreading). */
export function newReference() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return "TS-" + [...bytes].map((b) => alphabet[b % alphabet.length]).join("");
}

/**
 * Builds the row to insert. `incident` comes from the alert; `share` is what
 * the user filled in and agreed to on the help page.
 */
export function buildCase(incident, share) {
  if (!share?.consent) throw new Error("Consent is required before sending a case.");
  const method = CONTACT_METHODS.includes(share.contactMethod) ? share.contactMethod : "none";
  const row = {
    reference: share.reference ?? newReference(),
    platform: clip(incident.site, 100),
    site_url: share.includeLink === false ? null : clip(incident.url, LIMITS.url),
    sender: clip(share.sender ?? incident.sender, LIMITS.sender),
    message: share.includeMessage === false ? null : clip(incident.text, LIMITS.message),
    level: ["none", "concerning", "high"].includes(incident.level) ? incident.level : "concerning",
    categories: (incident.categories ?? []).slice(0, 7).map(String),
    explanation: clip(incident.explanation, LIMITS.explanation),
    detected_at: incident.detectedAt ?? new Date().toISOString(),
    contact_method: method,
    contact_value: method === "none" ? null : clip(share.contactValue, LIMITS.contact),
    safe_to_call: method === "none" ? null : !!share.safeToCall,
    best_time: method === "none" ? null : clip(share.bestTime, 100),
    preferred_language: LANGUAGES.includes(share.language) ? share.language : null,
    user_note: clip(share.note, LIMITS.note),
  };
  if (method !== "none" && !row.contact_value) throw new Error("Add how Tsinat can reach you, or choose “Don't contact me”.");
  return row;
}

export function casesConfigured(config) {
  return !!(config?.url && config?.key);
}

/** Inserts the case. Returns { ok, reference } or { ok: false, error }. */
export async function sendCase(row, config, fetchImpl = fetch) {
  if (!casesConfigured(config)) {
    return { ok: false, error: "Sending cases to Tsinat isn't set up in this version of SafeHer yet. Use the contacts below to reach an organisation directly." };
  }
  try {
    const res = await fetchImpl(`${config.url.replace(/\/$/, "")}/rest/v1/cases`, {
      method: "POST",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.warn("[SafeHer] case not accepted:", res.status, detail.slice(0, 300));
      return { ok: false, error: `Tsinat's server didn't accept the case (error ${res.status}). Please try again later, or contact an organisation below directly.` };
    }
    return { ok: true, reference: row.reference };
  } catch (e) {
    return { ok: false, error: "Couldn't reach Tsinat. Check your internet connection and try again." };
  }
}
