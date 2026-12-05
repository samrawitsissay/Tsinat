# SafeHer

**A browser extension (Chrome and Edge) that helps people recognise harmful messages online.** Built by Tsinat.

SafeHer checks incoming messages for signs of technology-facilitated gender-based violence: harassment, threats, sextortion, stalking, doxxing, gender-based hate and impersonation. It explains why a message was flagged and suggests options. It never replies, blocks or reports on the user's behalf.

## Features

| | |
|---|---|
| **Automatic detection** | On sites the user switches on, SafeHer watches for new incoming messages and marks harmful ones with an inline alert. High-concern messages are blurred until the user chooses to view them. |
| **Manual scanner** | Paste any message into the popup and press *Analyze*. Works on every site, including ones where automatic detection isn't possible. |
| **Two engines** | **On-device** (default): runs entirely in the browser, with nothing sent anywhere. **AI analysis** (optional, with Google Gemini or Anthropic Claude, using the user's own API key): understands context, subtle wording and many languages. If the AI is unavailable, SafeHer falls back to on-device automatically. |
| **Context-aware** | Uses up to 5 earlier messages in the conversation to spot escalation and repeated patterns. |
| **Multi-category results** | One message can be flagged as several categories, e.g. stalking + sextortion + gendered hate. |
| **Three clear levels** | *No clear concern* / *Potentially concerning* / *High concern*, each with a plain-language explanation and safety suggestions. |
| **Evidence locker** | Off by default. When enabled, *Save as evidence* stores the message, site, URL and time **on this device only**, with export to JSON or PDF. |
| **Amharic support** | Starter set of Amharic cues on-device; the AI engine handles Amharic, Afaan Oromo, Tigrinya and more. |

## Privacy by design

- No social media passwords, ever.
- Users choose each site. Chrome asks permission per site (`optional_host_permissions`), and content scripts are registered only for enabled sites.
- No message text is stored by default. The AI result cache lives in memory only and holds hashes, not text.
- AI analysis is opt-in, and the settings page states exactly what is sent (the message, plus up to 5 earlier messages if the user allows it).
- Uses `activeTab` instead of `tabs`, so there is no "read your browsing history" install warning.

## Install

**You need:** [Node.js](https://nodejs.org) 20.12 or newer, [Git](https://git-scm.com), and Google Chrome or Microsoft Edge.

```bash
git clone https://github.com/<your-account>/SafeHer.git
cd SafeHer
npm install
npm run build          # builds the extension into dist/
```

**Load it into the browser**

1. Open `chrome://extensions` (in Edge: `edge://extensions`).
2. Turn on **Developer mode** (top right in Chrome, left sidebar in Edge).
3. Click **Load unpacked** and select the `dist` folder.
4. Pin SafeHer from the puzzle-piece **Extensions** menu so its icon stays in the toolbar.

**After changing the code:** run `npm run build`, click the reload ↻ button on SafeHer in the extensions page, then reload any tab you're testing on.

## Try it

**Demo chat (works offline, no accounts needed)**

```bash
npm run demo           # demo chat at http://localhost:8787
```

1. Open http://localhost:8787, click the SafeHer icon and switch on **SafeHer demo chat**. The browser asks for permission for that site.
2. Click a scenario (e.g. *Escalating ex*), or type your own message and press **Receive**.
3. Harmful messages get an inline alert chip. High-concern ones are blurred until you click **Details**.

**On a real site, e.g. WhatsApp Web**

1. Open https://web.whatsapp.com, click the SafeHer icon and switch on **WhatsApp Web**.
2. Open a chat. SafeHer checks received messages in the open conversation (not the previews in the chat list).
3. The popup shows what it is doing, e.g. *"Watching 11 received messages, 2 flagged."*

**Manual scanner (any site):** click the SafeHer icon, paste a message and press **Analyze**.

**Optional AI analysis:** open Settings (⚙ in the popup) → *How messages are analysed* → **AI analysis**, choose a provider, paste your API key and click **Save & test**.
- Google Gemini: free key at https://aistudio.google.com/apikey
- Anthropic Claude: key at https://console.anthropic.com

## Supported sites

| Site | Status |
|---|---|
| SafeHer demo chat (localhost) | **Tested** end-to-end (automated) |
| WhatsApp Web | **Beta, confirmed working** on a logged-in account (December 2026 layout). Covered by `npm run test:sites`. |
| Discord, Telegram Web, X, Reddit, Messenger, Instagram, LinkedIn, TikTok | **Beta**: selectors written for each site's markup but not yet verified with logged-in accounts |

Sites change their HTML often. To fix or add a site, edit its `message` / `incoming` / `outgoing` selectors in [src/lib/sites.js](src/lib/sites.js) and add a sample of its markup to [test/sites.test.mjs](test/sites.test.mjs). The manual scanner always works as a fallback.

## Troubleshooting

| Problem | What to do |
|---|---|
| Nothing is flagged on a site | Click the SafeHer icon and read the status line. *"Reload this tab"*: reload it. *"No received messages found"*: open a chat; if it still finds none, the site's layout has changed and `src/lib/sites.js` needs new selectors. |
| Messages are found but a harmful one isn't flagged | Paste it into the manual scanner. If that also says *No clear concern*, the on-device rules don't cover that wording: add a rule in `src/lib/detector.js` and a case in `test/dataset.mjs`, or turn on AI analysis. |
| Stopped working after rebuilding | Click reload ↻ on SafeHer in the extensions page, then reload the tab. Tabs that were open before the reload keep an old, disconnected copy. |
| See each step SafeHer takes | In the site's DevTools console run `localStorage.safeherDebug = "1"`, reload, and filter the console by `SafeHer`. Turn off with `localStorage.removeItem("safeherDebug")`. |

## Tests and accuracy

```bash
npm test             # on-device detector dataset (78 cases) + AI engine contract tests (mocked, no key needed)
npm run eval         # held-out + blind sets for the on-device engine
npm run test:sites   # site selectors against sample WhatsApp markup (uses Playwright's Chromium)
npm run e2e          # test:sites, then loads the extension in Chromium and runs the end-to-end checks
npm run eval:ai      # on-device vs AI on the held-out and blind sets (needs an API key, see below)
```

`npm run e2e` needs Playwright's browser the first time: `npx playwright install chromium`.

`npm run eval:ai` uses Gemini by default; add `-- claude` for Claude. Put the key in a `.env` file in the project folder (it's in `.gitignore`, so it is never committed):

```
GEMINI_API_KEY=...
ANTHROPIC_API_KEY=...
```

If `GEMINI_API_KEY` is set, `npm run e2e` also runs one live Gemini check. That check calls Google's servers, so it can occasionally fail when the API is busy; rerun before investigating.

On-device engine accuracy:

| Set | Recall (harmful caught) | False alarms |
|---|---|---|
| Development set (tuned on) | 100% (49/49) | 0% (0/29) |
| Held-out v1, **first run** | 50% (10/20) | 5% (1/20) |
| Blind v2, **first run** (most honest) | **40% (6/15)** | **0% (0/15)** |
| Held-out v1, current (no longer unseen) | 95% (19/20) | 0% (0/20) |
| Blind v2, current (no longer unseen) | 73% (11/15) | 0% (0/15) |

The on-device engine is precise but narrow: it rarely raises false alarms but misses subtle or indirect wording (for example "Your husband would love to see them", "Who is he?"). That's what AI analysis is for. Run `npm run eval:ai` with a key to get its numbers on the same sets.

## Packaging

```bash
npm run package      # builds, then writes safeher-<version>.zip (for sharing or the Chrome Web Store / Edge Add-ons)
```

## Project layout

```
src/
  manifest.json          MV3 manifest
  background.js          service worker: routing, AI rate limiting, per-site script registration, badge
  lib/detector.js        on-device engine (cue combinations, obfuscation handling, benign idioms, context)
  lib/ai.js              AI engine: shared prompt, output schema and fallback to on-device
  lib/providers/         Gemini (default) and Claude (claude-opus-5-5) clients
  lib/categories.js      categories, levels, safety suggestions
  lib/sites.js           supported sites and selectors
  lib/settings.js        settings + evidence locker (chrome.storage.local)
  content/content.js     finds messages, shows chips, panel and toast (Shadow DOM)
  popup/                 site toggle + manual scanner
  options/               privacy promise, engine, sites, alerts, evidence locker
demo/index.html          demo messaging app with scripted scenarios
scripts/                 build, demo server, packaging, AI evaluation, icons
test/                    dataset, held-out and blind sets, AI contract tests, site selector test, end-to-end test
```

## Limitations and next steps

- Verify the remaining beta site selectors with test accounts. Telegram Web is the best next candidate.
- Check WhatsApp chat-list previews too, so a warning can appear before a chat is opened.
- Native-speaker review and expansion of the Amharic cues in `detector.js`, plus Afaan Oromo and Tigrinya.
- A small backend proxy, so users don't need their own API key (the key stays server-side, with rate limiting).
- Add verified local helplines (e.g. GBV hotlines in Ethiopia) to the suggestions.
- SafeHer is an awareness tool and can be wrong in both directions. It never replaces the user's judgement.
