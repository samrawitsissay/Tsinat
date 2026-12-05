// Shared category definitions: labels, plain-language descriptions and
// safety suggestions. Used by the local detector, the AI engine and the UI.

export const CATEGORIES = {
  harassment: {
    label: "Harassment",
    icon: "💬",
    description: "Insults, degrading language or repeated unwanted contact meant to intimidate or upset.",
    suggestions: [
      "You don't have to reply. Engaging often encourages more messages.",
      "Consider the platform's mute, restrict or block options.",
    ],
  },
  threat: {
    label: "Threat of violence",
    icon: "⚠️",
    description: "Language that threatens physical harm to you or people close to you.",
    suggestions: [
      "If you feel you are in immediate danger, contact local emergency services.",
      "Preserve the message (screenshot with date, time and username) before blocking, if it is safe to do so.",
      "Tell someone you trust what is happening.",
    ],
  },
  sextortion: {
    label: "Sexual coercion / sextortion",
    icon: "🔒",
    description: "Pressure for sexual content, or threats to share intimate images unless you do something.",
    suggestions: [
      "Do not pay or send more images. Complying rarely stops the demands.",
      "Preserve evidence, then use the platform's report option for non-consensual intimate imagery.",
      "Reach out to someone you trust. This is not your fault.",
    ],
  },
  stalking: {
    label: "Stalking / monitoring",
    icon: "👁️",
    description: "Signs that someone is tracking your location, movements or activity without consent.",
    suggestions: [
      "Review location sharing and the devices logged in to your accounts.",
      "Vary routines where possible and let someone trusted know your plans.",
      "Keep a dated record of each incident.",
    ],
  },
  doxxing: {
    label: "Doxxing / exposure threat",
    icon: "📍",
    description: "Threats to publish your private details such as your address, phone number, workplace or family.",
    suggestions: [
      "Check what personal information about you is publicly visible and tighten privacy settings.",
      "Report the account to the platform. Exposing private information usually breaks platform rules.",
      "Preserve the message as evidence.",
    ],
  },
  gendered_hate: {
    label: "Gender-based hate",
    icon: "🚫",
    description: "Misogynistic slurs or attacks targeting you because of your gender.",
    suggestions: [
      "This reflects on the sender, not on you.",
      "Consider reporting the message as hate speech on the platform.",
    ],
  },
  impersonation: {
    label: "Impersonation / scam",
    icon: "🎭",
    description: "Someone pretending to be a person or organisation you trust, often to get codes, passwords or money.",
    suggestions: [
      "Never share verification codes or passwords, even with 'support'.",
      "Verify the person through a different channel you already trust.",
      "Report the account as impersonation.",
    ],
  },
};

export const CATEGORY_IDS = Object.keys(CATEGORIES);

export const LEVELS = {
  none: { label: "No clear concern detected", short: "Looks OK", color: "#2e7d5b" },
  concerning: { label: "Potentially concerning", short: "Concerning", color: "#c77700" },
  high: { label: "High concern", short: "High concern", color: "#c62845" },
};

export const GENERAL_SUGGESTIONS = [
  "Preserve evidence (screenshots with date and username) if it is safe to do so.",
  "Use the platform's block or report options if you choose to.",
  "Talk to someone you trust.",
];

/** Merge category-specific suggestions into a short, de-duplicated list. */
export function suggestionsFor(categoryIds, level) {
  if (level === "none") return [];
  const out = [];
  for (const id of categoryIds) {
    for (const s of CATEGORIES[id]?.suggestions ?? []) if (!out.includes(s)) out.push(s);
  }
  for (const s of GENERAL_SUGGESTIONS) if (out.length < 5 && !out.includes(s)) out.push(s);
  return out.slice(0, 5);
}
