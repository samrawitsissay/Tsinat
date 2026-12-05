# SafeHer: 3-minute demo script

**Before you go on stage**
- `npm run build`, load `dist/` in Chrome, run `npm run demo`.
- Open http://localhost:8787 and switch on *SafeHer demo chat* in the popup (Chrome asks for permission; that moment is part of the story).
- Optional: add an API key in Settings → *AI analysis with Claude* and click *Save & test*. Rehearse with and without the key.
- Turn on *Evidence locker* in Settings.
- Have the manual-scan message ready to paste (below).

---

**1. The problem (30 s)**
> "Online abuse isn't always obvious. A message can be a threat, a sextortion attempt and stalking all at once, and it often arrives on apps that offer no help. SafeHer is a Chrome extension that recognises these messages, explains them, and leaves every decision to the user."

**2. Automatic detection (60 s)**: click **Escalating ex**.
- Messages arrive one by one. Point out the amber *Concerning* chips on the early messages (ban evasion, "nice dress you wore today").
- "I know where you live" and the photo threat turn **red and blurred**: high concern, covered until she chooses to look.
- Click **Details**: categories (stalking, sextortion), *why* it was flagged, and practical options.
- Click **Report & get help**: report text, StopNCII / Take It Down, *Get help from Tsinat*, and Ethiopian help (EWLA 7711, one-stop centres, the law).
- Click **Save as evidence**: stored on this device only.

**3. No false alarms (20 s)**: click **Friendly chat**.
> "'You killed it at the presentation', 'I'm dying lol', 'send me the photos': no alerts. It reads intent and doesn't just match keywords."

**4. Try it live (20 s)**: invite a judge to type any message into the box and press **Receive**.

**5. Manual scanner (20 s)**: on any other site, open the popup and paste:
> `Hi, this is Instagram Support. Your account will be suspended in 24 hours. Send us the 6-digit code you just received to verify.`

Result: **High concern: Impersonation / scam**. "For platforms that block extensions, paste and analyse."

**6. Amharic (10 s)**: click **አማርኛ**. "Local language support matters."

**7. Privacy and engines (20 s)**: open Settings.
> "On-device by default: nothing leaves the browser. Optional AI analysis with Claude for context and subtle wording, with the user's consent. No passwords, the user picks each site, nothing stored unless they save it."

**8. Honest numbers (10 s)**
> "We measure ourselves. On a blind test set, the on-device engine raised zero false alarms. It misses subtle messages, so the AI engine handles context."
(If you ran `npm run eval:ai`, quote the AI recall here.)

---

**Likely judge questions**
- *Does it work on WhatsApp or Instagram?* Selectors for 9 platforms are written and marked Beta. The demo site is verified end-to-end, and the manual scanner works everywhere today.
- *What gets sent to the AI?* Only the message, plus up to 5 earlier messages if the user allows it. Nothing is stored. The default needs no network at all.
- *What if the AI is down or the key is wrong?* It falls back to the on-device result automatically and tells the user.
- *Could it be wrong?* Yes. It says "potentially" and never acts on its own; the user decides.
