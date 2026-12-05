// Checks for reporting plans, report text, the Telegram email, Tsinat cases
// and the Ethiopian help directory.  Usage: node test/reporting.test.mjs
import { PLATFORMS, REASONS, reasonFor, reportPlan, reportSummary, reportEmailUrl } from "../src/lib/reporting.js";
import { buildCase, sendCase, newReference, casesConfigured } from "../src/lib/cases.js";
import { ORGANISATIONS, IMAGE_REMOVAL, POLICE } from "../src/lib/resources.js";
import { SITES } from "../src/lib/sites.js";
import { CATEGORY_IDS } from "../src/lib/categories.js";

let failed = 0;
const check = (cond, label) => { console.log(`${cond ? "PASS" : "FAIL"}  ${label}`); if (!cond) failed++; };
const throws = (fn) => { try { fn(); return false; } catch { return true; } };

console.log("-- Reporting plans");
check(SITES.filter((s) => s.id !== "demo").every((s) => PLATFORMS[s.id]), "every real site has reporting steps");
check(CATEGORY_IDS.every((c) => REASONS[c]), "every category maps to a report reason");
check(reasonFor(["harassment", "sextortion"]).id === "sextortion", "most serious category picks the reason");
check(reasonFor([]).id === "harassment", "no category falls back to harassment");
const ig = reportPlan("instagram", ["threat", "stalking"]);
check(ig.platform === "Instagram" && ig.canAuto && ig.steps.some((s) => s.includes(ig.reason.label)), "Instagram plan: automatic, steps name the reason");
const wa = reportPlan("whatsapp", ["harassment"]);
check(wa.canAuto && PLATFORMS.whatsapp.routes.length === 2 && wa.confirm, "WhatsApp: automatic, two routes, explains what is sent");
check(PLATFORMS.whatsapp.routes.every((r) => r.at(-1).action === "point"), "WhatsApp routes stop at the Report button (never press it)");
check(!PLATFORMS.demo && reportPlan("demo", ["threat"]) === null, "demo chat has no platform reporting");
check(reportPlan("telegram", ["harassment"]).canAuto === false, "Telegram: written steps only");
check(reportPlan("nowhere", ["threat"]) === null, "unknown platform: no plan");
check(reportPlan("tiktok", ["sextortion"]).imageRemoval === true, "sextortion offers image removal");
check(Object.values(PLATFORMS).every((p) => !p.helpUrl || p.helpUrl.startsWith("https://")), "help links are https");

console.log("-- Report text and email");
const incident = {
  text: "I know where you live. Answer me or I post your photos", sender: "@bad_actor", site: "Telegram", siteId: "telegram",
  url: "https://web.telegram.org/k/#@bad_actor", level: "high", categories: ["stalking", "sextortion"],
  explanation: "Threatens exposure.", detectedAt: "2026-12-05T10:00:00Z",
};
const summary = reportSummary(incident);
check(summary.includes("@bad_actor") && summary.includes(incident.text) && summary.includes("Telegram"), "summary includes account, message and platform");
const mail = reportEmailUrl("telegram", incident);
check(mail.startsWith("mailto:abuse@telegram.org?subject="), "Telegram report email goes to abuse@telegram.org");
check(decodeURIComponent(mail).includes("@bad_actor"), "email body includes the account");
const long = reportEmailUrl("telegram", { ...incident, text: "x".repeat(20000) });
check(long.length < 6000, `long messages are shortened for the email link (${long.length} chars)`);
check(reportEmailUrl("instagram", incident) === null, "no email option where the platform has none");

console.log("-- Tsinat cases");
check(throws(() => buildCase(incident, { consent: false })), "no consent: nothing is built");
check(throws(() => buildCase(incident, { consent: true, contactMethod: "phone", contactValue: " " })), "contact method without contact details is refused");
const row = buildCase(incident, { consent: true, contactMethod: "none", contactValue: "0911", includeMessage: false, language: "Amharic" });
check(row.message === null && row.contact_value === null && row.safe_to_call === null, "unticked/unused fields are not sent");
check(row.preferred_language === "Amharic" && row.categories.length === 2 && row.level === "high", "case keeps language, categories and level");
check(/^TS-[A-Z2-9]{8}$/.test(newReference()), "reference format matches the database check");
const big = buildCase({ ...incident, text: "y".repeat(9000) }, { consent: true, contactMethod: "telegram", contactValue: "@me" });
check(big.message.length === 4000 && big.contact_value === "@me", "long text is cut to the database limit");
check(!casesConfigured(null) && !casesConfigured({ url: "https://x.supabase.co" }), "missing config is detected");
const notSetUp = await sendCase(row, null, () => { throw new Error("must not be called"); });
check(!notSetUp.ok && /isn't set up/.test(notSetUp.error), "not configured: nothing is sent");
let sent;
const ok = await sendCase(row, { url: "https://x.supabase.co/", key: "anon" }, async (url, init) => { sent = { url, init }; return { ok: true }; });
check(ok.ok && ok.reference === row.reference, "configured: returns the reference");
check(sent.url === "https://x.supabase.co/rest/v1/cases" && sent.init.headers.apikey === "anon" && sent.init.headers.Prefer === "return=minimal", "posts to the cases table without reading anything back");
const denied = await sendCase(row, { url: "https://x.supabase.co", key: "anon" }, async () => ({ ok: false, status: 401, text: async () => "denied" }));
check(!denied.ok && /401/.test(denied.error), "server refusal is reported to the user");
const offline = await sendCase(row, { url: "https://x.supabase.co", key: "anon" }, async () => { throw new TypeError("Failed to fetch"); });
check(!offline.ok && /internet/.test(offline.error), "offline is reported to the user");

console.log("-- Ethiopian help directory");
const ewla = ORGANISATIONS.find((o) => o.id === "ewla");
check(ewla?.contacts.some((c) => c.value === "7711"), "EWLA free hotline 7711 listed");
check(ORGANISATIONS.every((o) => o.source && o.contacts.length), "every organisation has contacts and a source");
check(ORGANISATIONS.every((o) => o.contacts.filter((c) => c.type === "web").every((c) => c.value.startsWith("https://"))), "organisation links are https");
check(!JSON.stringify(ORGANISATIONS).includes("6388"), "closed Alegnta hotline (6388) is not listed");
check(POLICE.emergency.value === "991", "police emergency number shown");
check(IMAGE_REMOVAL.map((s) => s.id).join() === "stopncii,takeitdown", "StopNCII and Take It Down offered");

console.log(failed ? `\n${failed} check(s) failed` : "\nAll reporting checks passed");
process.exit(failed ? 1 : 0);
