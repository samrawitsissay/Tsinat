# SafeHer

**A browser extension (Chrome and Edge) that helps people recognise harmful messages online.** Built by Tsinat.

SafeHer checks incoming messages for signs of technology-facilitated gender-based violence: harassment, threats, sextortion, stalking, doxxing, gender-based hate and impersonation. It explains why a message was flagged, suggests options, and helps the user report it and get help in Ethiopia. It never replies, blocks or reports on its own: every report starts with the user pressing a button, and the user submits it.

## Features

| | |
|---|---|
| **Automatic detection** | On sites the user switches on, SafeHer watches for new incoming messages and marks harmful ones with an inline alert. High-concern messages are blurred until the user chooses to view them. |
| **Manual scanner** | Paste any message into the popup and press *Analyze*. Works on every site, including ones where automatic detection isn't possible. |
| **Two engines** | **On-device** (default): runs entirely in the browser, with nothing sent anywhere. **AI analysis** (optional, with Google Gemini or Anthropic Claude, using the user's own API key): understands context, subtle wording and many languages. If the AI is unavailable, SafeHer falls back to on-device automatically. |
| **Context-aware** | Uses up to 5 earlier messages in the conversation to spot escalation and repeated patterns. |
| **Multi-category results** | One message can be flagged as several categories, e.g. stalking + sextortion + gendered hate. |
| **Three clear levels** | *No clear concern* / *Potentially concerning* / *High concern*, each with a plain-language explanation and safety suggestions. |
| **Report on the platform** | *Report on WhatsApp* (or the current site) on an alert. On WhatsApp Web, SafeHer opens WhatsApp's own report screen for the open chat and highlights its Report button; on Instagram it opens the report menu and highlights the reason that fits. The user presses the final button. If a step can't be found (or on other sites), it shows the steps instead. |
| **Report & get help page** | The report reason that fits, steps and official help link for each platform, a ready-to-paste report text, a prepared report email for Telegram, intimate-image removal (StopNCII.org, Take It Down) for sextortion, and *Get help from Tsinat*. |
| **Get help from Tsinat** | With the user's consent, sends the case (only the fields she chooses, plus how and when it is safe to contact her) to the Tsinat support dashboard, where staff can escalate it. |
| **Help in Ethiopia** | EWLA's free 7711 hotline, Setaweet, NEWA, the GBV one-stop centres in Addis Ababa, how to report to the police, and plain-language notes on Proclamations 958/2016 and 1185/2020. Quick exit button on the page. |
| **Evidence locker** | Off by default. When enabled, *Save as evidence* stores the message, sender (when visible), site, URL, time and a SHA-256 fingerprint **on this device only**, with export to JSON or PDF. Optionally saves high-concern messages automatically, and always keeps a copy before reporting. |
| **Amharic support** | Starter set of Amharic cues on-device; the AI engine handles Amharic, Afaan Oromo, Tigrinya and more. |

## Privacy by design

- No social media passwords, ever.
- Users choose each site. Chrome asks permission per site (`optional_host_permissions`), and content scripts are registered only for enabled sites.
- No message text is stored by default. The AI result cache lives in memory only and holds hashes, not text.
- Nothing is sent to Tsinat unless the user fills in the form and ticks the consent box. The extension can only add cases; it can't read any back (enforced by row-level security in [supabase/schema.sql](supabase/schema.sql)).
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

## Reporting

No platform lets outside apps file abuse reports, so SafeHer reports from inside the user's own logged-in session, only when she presses **Report**:

| Site | Report button does |
|---|---|
| WhatsApp Web | Opens ⋮ Menu → Report (or, if that isn't there, the contact's profile → "Report …") and highlights WhatsApp's Report button. WhatsApp then receives the last 5 messages of the chat. **Beta**: checked against an imitation of WhatsApp's page (`npm run test:sites`); confirm on a real chat. |
| Instagram | Same (**beta**: written against Instagram's labels "More" → "Report"; not yet verified on a logged-in account). Falls back to written steps. |
| All other sites | Shows written steps for that platform |
| SafeHer demo chat | No platform reporting (it isn't a real platform); *Report & get help* still works |

**Testing on a real WhatsApp chat:** load `dist/` in Chrome, switch on WhatsApp Web in the SafeHer popup, and ask a friend to send you a test message such as "I know where you live". Click **Details → Report on WhatsApp**. SafeHer should open WhatsApp's report popup with the **Report** button outlined in pink. Press **Cancel** so your friend isn't reported. If it shows the written steps instead, run `localStorage.safeherDebug = "1"` in the WhatsApp tab's console, reload, try again, and look for the `[SafeHer] report result` line: `step` says which step failed (0 = menu button, 1 = Report item, 2 = Report button). Update the labels in the `routes` for WhatsApp in `src/lib/reporting.js` to match what WhatsApp shows.

Platform steps, report reasons and help links are in [src/lib/reporting.js](src/lib/reporting.js). Links for Facebook/Messenger, WhatsApp, LinkedIn and Telegram were confirmed on 2026-12-05; Instagram, X, TikTok, Discord and Reddit could not be checked automatically, so open them in a browser before launch. Ethiopian contacts are in [src/lib/resources.js](src/lib/resources.js): confirm them with each organisation before launch.

For faster action than a normal user report, Tsinat can apply to platform programmes for safety organisations (Meta's Trusted Partner programme, TikTok's Community Partner Channel) and escalate dashboard cases through them.

## Get help from Tsinat (cases dashboard)

1. Create a Supabase project and run [supabase/schema.sql](supabase/schema.sql) in its SQL editor.
2. Put the project URL and **anon** key in a `.env` file in the project root, then `npm run build`:
   ```
   SAFEHER_SUPABASE_URL=https://<project>.supabase.co
   SAFEHER_SUPABASE_ANON_KEY=...
   ```
   Without them, the *Get help from Tsinat* form says it isn't set up and sends nothing.
3. Dashboard: in `dashboard/`, create `.env.local` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then `npm install && npm run dev`.
4. Staff sign up on the dashboard, then an admin adds them to the `staff` table (see the end of `schema.sql`). Until then they see no cases.

The anon key is public by design (it ships inside the extension). Security comes from the row-level security policies: the public key can only insert new cases, and only staff can read or update them. Consider adding rate limiting (e.g. a Supabase Edge Function) before a public launch.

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
npm test             # on-device detector dataset (78 cases) + AI engine contract tests (mocked, no key needed) + reporting, cases and directory checks
npm run eval         # held-out + blind sets for the on-device engine
npm run test:sites   # site selectors against sample WhatsApp markup (uses Playwright's Chromium)
npm run e2e          # test:sites, then builds dist-e2e, loads it in Chromium and runs the end-to-end checks (incl. reporting and a fake Tsinat server)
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
  lib/sites.js           supported sites, selectors and sender lookup
  lib/reporting.js       per-platform report reasons, steps, help links, report text and email
  lib/cases.js           "Get help from Tsinat": builds and sends a consented case
  lib/resources.js       Ethiopian organisations, one-stop centres, police steps, laws, image removal
  lib/settings.js        settings + evidence locker (chrome.storage.local)
  content/content.js     finds messages, shows chips, panel and toast (Shadow DOM)
  content/reporter.js    opens a platform's report menu and highlights the matching reason
  help/                  "Report & get help" page
  popup/                 site toggle + manual scanner
  options/               privacy promise, engine, sites, alerts, evidence locker
demo/index.html          demo messaging app with scripted scenarios and a report menu
supabase/schema.sql      cases table and row-level security for the Tsinat dashboard
dashboard/               Tsinat staff dashboard (React + Supabase)
scripts/                 build, demo server, packaging, AI evaluation, icons
test/                    dataset, held-out and blind sets, AI contract tests, site selector test, end-to-end test
```

## Limitations and next steps

- Verify the remaining beta site selectors with test accounts. Telegram Web is the best next candidate.
- Check WhatsApp chat-list previews too, so a warning can appear before a chat is opened.
- Native-speaker review and expansion of the Amharic cues in `detector.js`, plus Afaan Oromo and Tigrinya.
- A small backend proxy, so users don't need their own API key (the key stays server-side, with rate limiting).
- Verify Instagram's automatic report steps on a logged-in account, then add automatic steps for Facebook/Messenger and X.
- Translate the alerts, help page and directory into Amharic, Afaan Oromo and Tigrinya.
- Confirm every directory contact with the organisations, and add regional one-stop centres.
- SafeHer is an awareness tool and can be wrong in both directions. It never replaces the user's judgement.
