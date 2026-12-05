// Supported websites and how SafeHer finds incoming messages on each.
//
// status:
//   "tested"  - automatic detection verified end-to-end in this repo
//   "beta"    - selectors written against the site's current markup but not
//               yet verified with a logged-in account; sites change their HTML
//               often, so manual scanning is always available as a fallback.
//
// message:  CSS selector for one message's text element.
// incoming: optional selector; the message must be inside an element matching
//           it (used to skip messages the user sent themselves).
// outgoing: optional selector; messages inside it are skipped.
// sender:   optional, best effort: how to find who sent a message, for evidence
//           and reports. { page: selector } reads the open chat's header;
//           { closest, find?, attr? } looks around the message. If nothing is
//           found the user can type the username on the help page.

export const SITES = [
  {
    id: "demo", name: "SafeHer demo chat", status: "tested",
    hosts: ["localhost", "127.0.0.1"], origins: ["http://localhost/*", "http://127.0.0.1/*"],
    message: "[data-safeher-message]", incoming: '[data-direction="in"]',
    sender: { page: "#nameH" },
  },
  {
    id: "whatsapp", name: "WhatsApp Web", status: "beta",
    hosts: ["web.whatsapp.com"], origins: ["https://web.whatsapp.com/*"],
    // Two WhatsApp Web layouts are supported:
    //  - older: received bubbles have class .message-in; message data-id
    //    starts with "false_" (received) or "true_" (sent).
    //  - current (seen December 2026): no .message-in, and data-id no longer
    //    says who sent it. Each bubble is [data-testid="msg-container"] and its
    //    text is [data-testid="selectable-text"]. Sent bubbles are recognised
    //    by their delivery ticks / clock icon, which received bubbles never have.
    message: [
      ".message-in span.selectable-text", ".message-in .copyable-text span[dir]",
      '[data-id^="false_"] span.selectable-text', '[data-id^="false_"] [data-pre-plain-text] span[dir]',
      '[data-testid="msg-container"] [data-testid="selectable-text"]',
    ].join(", "),
    incoming: '.message-in, [data-id^="false_"], [data-testid="msg-container"]',
    outgoing: [
      ".message-out", '[data-id^="true_"]',
      '[data-testid="msg-container"]:has([data-icon*="check"], [data-icon="msg-time"], [data-icon*="clock"], [data-testid*="msg-dblcheck"], [data-testid*="msg-check"], [aria-label=" Read "], [aria-label=" Delivered "], [aria-label=" Sent "])',
    ].join(", "),
  },
  {
    id: "discord", name: "Discord", status: "beta",
    hosts: ["discord.com"], origins: ["https://discord.com/*"],
    message: 'li[id^="chat-messages-"] div[id^="message-content-"]',
    sender: { closest: 'li[id^="chat-messages-"]', find: '[id^="message-username-"]' },
  },
  {
    id: "telegram", name: "Telegram Web", status: "beta",
    hosts: ["web.telegram.org"], origins: ["https://web.telegram.org/*"],
    message: ".bubble.is-in .message, .bubble.is-in .translatable-message, .Message:not(.own) .text-content",
    sender: { page: ".chat-info .peer-title, .ChatInfo .fullName" },
  },
  {
    id: "x", name: "X (Twitter)", status: "beta",
    hosts: ["x.com", "twitter.com"], origins: ["https://x.com/*", "https://twitter.com/*"],
    message: '[data-testid="tweetText"], [data-testid="messageEntry"] [data-testid="tweetText"], [data-testid="DMConversationEntry"] span',
    sender: { closest: "article", find: '[data-testid="User-Name"]' },
  },
  {
    id: "reddit", name: "Reddit", status: "beta",
    hosts: ["www.reddit.com", "reddit.com", "old.reddit.com", "chat.reddit.com"],
    origins: ["https://www.reddit.com/*", "https://old.reddit.com/*", "https://chat.reddit.com/*"],
    message: 'shreddit-comment div[slot="comment"], .comment .usertext-body .md, .message .md',
    sender: { closest: "shreddit-comment", attr: "author" },
  },
  {
    id: "messenger", name: "Facebook Messenger", status: "beta",
    hosts: ["www.messenger.com", "www.facebook.com"], origins: ["https://www.messenger.com/*", "https://www.facebook.com/*"],
    message: 'div[role="row"] div[dir="auto"]',
  },
{
  id: "instagram",
  name: "Instagram",
  status: "beta",
  hosts: ["www.instagram.com"],
  origins: ["https://www.instagram.com/*"],
  message: '[role="article"]',
},
  {
    id: "linkedin", name: "LinkedIn", status: "beta",
    hosts: ["www.linkedin.com"], origins: ["https://www.linkedin.com/*"],
    message: ".msg-s-event-listitem--other .msg-s-event-listitem__body, .comments-comment-item__main-content",
    sender: { page: ".msg-entity-lockup__entity-title" },
  },
  {
    id: "tiktok", name: "TikTok", status: "beta",
    hosts: ["www.tiktok.com"], origins: ["https://www.tiktok.com/*"],
    message: '[data-e2e="comment-level-1"], [data-e2e="comment-level-2"], [data-e2e="chat-item"] p',
  },
];

export function siteForHost(hostname) {
  return SITES.find((s) => s.hosts.includes(hostname)) ?? null;
}

export function siteForUrl(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return null;
    return siteForHost(u.hostname);
  } catch {
    return null;
  }
}
