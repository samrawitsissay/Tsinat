// How to report a flagged message to each platform.
//
// No platform offers an API for third parties to file abuse reports, so
// SafeHer reports from inside the user's own logged-in session:
//   - `routes`: ways to reach the platform's report screen, tried in order.
//     Each is a list of steps SafeHer performs when the user presses
//     "Report on <platform>". The last step points at the matching reason
//     (or the final Report button) WITHOUT pressing it: the user submits,
//     so nothing is ever filed without them.
//   - `steps`: the same flow written out for the user, shown when automatic
//     reporting isn't available on a site or a step can't be found (platforms
//     change their pages often).
//
// helpVerified: whether `helpUrl` was confirmed to load the platform's
// reporting help page (checked 2026-12-05). Unverified links still point to
// the platform's official help centre.

import { CATEGORIES } from "./categories.js";

// Report reasons as platforms usually word them, per SafeHer category.
// `match` finds the option in the platform's own report menu (first match wins).
export const REASONS = {
  harassment: { label: "Bullying or harassment", match: ["bully", "harass", "unwanted contact", "abuse"] },
  threat: { label: "Violence or threats", match: ["violence", "threat", "danger", "harm", "bully", "harass"] },
  sextortion: { label: "Nudity or sexual activity (sextortion)", match: ["sextortion", "sharing private images", "nudity", "sexual", "intimate"] },
  stalking: { label: "Bullying or unwanted contact", match: ["unwanted contact", "stalk", "bully", "harass"] },
  doxxing: { label: "Sharing private information", match: ["private information", "personal information", "privacy", "bully", "harass"] },
  gendered_hate: { label: "Hate speech", match: ["hate", "bully", "harass"] },
  impersonation: { label: "Pretending to be someone / scam", match: ["pretend", "impersonat", "scam", "fraud", "fake"] },
};

/** The single report reason that fits a result best (most serious category first). */
const PRIORITY = ["sextortion", "threat", "doxxing", "stalking", "impersonation", "gendered_hate", "harassment"];
export function reasonFor(categoryIds = []) {
  const id = PRIORITY.find((c) => categoryIds.includes(c)) ?? "harassment";
  return { id, ...REASONS[id] };
}

// Shared automatic step for "hover the message so its menu button appears".
const HOVER = { action: "hover", target: "message" };

export const PLATFORMS = {
  instagram: {
    name: "Instagram",
    helpUrl: "https://help.instagram.com/568100683269916",
    helpVerified: false,
    steps: (r) => [
      "On a computer: hover over the message and click ⋯ (More). On your phone: press and hold the message.",
      "Choose Report.",
      `Choose “${r}”, then follow the steps and tap Submit report.`,
      "You can also block or restrict the account from their profile.",
    ],
    // Instagram web (direct messages). Unverified against a logged-in account:
    // if any step isn't found, SafeHer shows the steps above instead.
    routes: [[
      HOVER,
      { action: "click", within: "row", label: ["see more options", "^more$", "more options"] },
      { action: "click", text: ["^report$"] },
      { action: "point", reason: true },
    ]],
  },
  whatsapp: {
    name: "WhatsApp",
    helpUrl: "https://faq.whatsapp.com/1142481766359885",
    helpVerified: true,
    steps: () => [
      "In the open chat, click ⋮ (Menu) at the top right and choose Report. Or click the person's name at the top and choose “Report …”.",
      "Tick “Block contact and delete chat” if you want to (save evidence first).",
      "Press Report. WhatsApp receives the last 5 messages from this chat. The person is not told who reported them.",
      "In a group chat, this reports the whole group. To report one person, open their own chat first.",
    ],
    // WhatsApp has no report reasons: SafeHer opens the report screen and
    // points at its Report button. Tried in order:
    //  1. chat menu (⋮) in the open chat's header → "Report"
    //  2. the contact's profile (click the header) → "Report <name>"
    routes: [
      [
        { action: "click", scope: "#main header", label: ["^menu$", "^more options$", "^menu options$"] },
        { action: "click", text: ["^report$", "^report (contact|chat|group|business)$"] },
        { action: "point", inDialog: true, text: ["^report$"] },
      ],
      [
        { action: "click", scope: "#main header", label: ["profile details", "contact info", "^profile$"] },
        { action: "click", text: ["^report .+"] },
        { action: "point", inDialog: true, text: ["^report$"] },
      ],
    ],
    confirm: "WhatsApp receives the last 5 messages from this chat. You can also tick “Block contact” before pressing Report.",
  },
  telegram: {
    name: "Telegram",
    helpUrl: "https://telegram.org/faq#q-there-39s-illegal-content-on-telegram-how-do-i-take-it-down",
    helpVerified: true,
    steps: (r) => [
      "Right-click the message (on your phone: press and hold it).",
      "Choose Report.",
      `Choose the reason closest to “${r}”.`,
      "For public channels, groups or bots you can also email Telegram (button below).",
    ],
    email: {
      to: "abuse@telegram.org",
      note: "Telegram handles emailed reports for public content (channels, groups, bots, sticker sets). Include t.me/… or @username links. Private one-to-one chats must be reported in the app.",
    },
  },
  messenger: {
    name: "Facebook / Messenger",
    helpUrl: "https://www.facebook.com/help/messenger-app/1165699260192280",
    helpVerified: true,
    steps: (r) => [
      "Open the chat and click the person's name (or ⓘ) at the top.",
      "Choose Report (on Facebook posts and comments: ⋯ → Report).",
      `Choose “${r}” and follow the steps.`,
    ],
  },
  x: {
    name: "X (Twitter)",
    helpUrl: "https://help.x.com/en/safety-and-security/report-abusive-behavior",
    helpVerified: false,
    steps: (r) => [
      "Click ⋯ on the post (in direct messages: hover the message and click ⋯).",
      "Choose Report.",
      `Choose “${r}” and follow the steps.`,
    ],
  },
  reddit: {
    name: "Reddit",
    helpUrl: "https://support.reddithelp.com/hc/en-us/articles/360058309512-How-do-I-report-a-post-or-comment",
    helpVerified: false,
    steps: (r) => ["Click ⋯ under the comment or message.", "Choose Report.", `Choose “${r}” and submit.`],
  },
  discord: {
    name: "Discord",
    helpUrl: "https://support.discord.com/hc/en-us/articles/360000291932-How-to-Properly-Report-Issues-to-Trust-Safety",
    helpVerified: false,
    steps: (r) => ["Right-click the message (on your phone: press and hold it).", "Choose Report Message.", `Choose “${r}” and submit.`],
  },
  linkedin: {
    name: "LinkedIn",
    helpUrl: "https://www.linkedin.com/help/linkedin/answer/a1336329",
    helpVerified: true,
    steps: (r) => ["Click ⋯ (More) on the message or comment.", "Choose Report.", `Choose “${r}” and submit.`],
  },
  tiktok: {
    name: "TikTok",
    helpUrl: "https://support.tiktok.com/en/safety-hc/report-a-problem",
    helpVerified: false,
    steps: (r) => ["Press and hold the comment or message (on a computer: click ⋯).", "Choose Report.", `Choose “${r}” and submit.`],
  },
};

/** Everything the UI needs to help someone report one result on one platform. */
export function reportPlan(platformId, categoryIds) {
  const p = PLATFORMS[platformId];
  if (!p) return null;
  const reason = reasonFor(categoryIds);
  return {
    platformId,
    platform: p.name,
    reason,
    steps: p.steps(reason.label),
    helpUrl: p.helpUrl,
    helpVerified: !!p.helpVerified,
    canAuto: !!p.routes,
    confirm: p.confirm ?? null,
    email: p.email ?? null,
    imageRemoval: categoryIds.includes("sextortion"),
  };
}

/**
 * A plain-text report summary the user can paste into a platform form,
 * an email, or hand to the police. `incident`: { text, sender, site, url,
 * level, categories: [ids], explanation, detectedAt }.
 */
export function reportSummary(incident) {
  const cats = (incident.categories ?? []).map((id) => CATEGORIES[id]?.label ?? id).join(", ") || "Harmful message";
  const when = incident.detectedAt ? new Date(incident.detectedAt).toUTCString() : new Date().toUTCString();
  return [
    `Report of abusive content: ${cats}`,
    "",
    `Platform: ${incident.site ?? "unknown"}`,
    incident.sender ? `Account that sent it: ${incident.sender}` : null,
    incident.url ? `Link: ${incident.url}` : null,
    `Received / seen: ${when}`,
    "",
    "Message:",
    `"${incident.text}"`,
    "",
    incident.explanation ? `Why this is harmful: ${incident.explanation}` : null,
    "",
    "This message breaks your rules on harassment and abuse. Please review it and take action against the account.",
  ].filter((l) => l !== null).join("\n");
}

/** mailto: link for platforms that accept reports by email (Telegram). Kept under URL length limits. */
export function reportEmailUrl(platformId, incident) {
  const email = PLATFORMS[platformId]?.email;
  if (!email) return null;
  const cats = (incident.categories ?? []).map((id) => CATEGORIES[id]?.label ?? id).join(", ") || "Abusive content";
  const subject = `Abuse report: ${cats}`;
  let body = reportSummary({ ...incident, text: clip(incident.text, 900) });
  body = clip(body, 1600);
  return `mailto:${email.to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function clip(s, n) {
  s = String(s ?? "");
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
