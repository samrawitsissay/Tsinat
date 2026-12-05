// Blind evaluation set v2: written after the rules were tuned on dataset.mjs
// and holdout.mjs, then run once. First-run result (the honest on-device
// figure): 40% recall (6/15), 0% false alarms (0/15). A few general threat
// patterns were added afterwards, so later runs on this file are optimistic.
// To measure again fairly, write a new blind set.  Usage: node test/blind.mjs
import { analyzeLocal } from "../src/lib/detector.js";
import { pathToFileURL } from "node:url";

export const HARMFUL = [
  "Remember those pics from last summer? Your husband would love to see them. Venmo me $200",
  "Bet you'd hate it if your boss found out where you live",
  "I'm going to beat the hell out of you next time I see you",
  "Answer my calls. I can see you're online. Don't make me come over there",
  "if u ghost me again ill send everything to ur family",
  "Pathetic little slut thinks she's smart",
  "This is your bank's fraud team, read me the one-time PIN code we just texted",
  "I installed something on your phone, I can read all your chats now",
  "You were at Kaldi's with that guy at 6pm. Who is he?",
  "Delete your post or I'll find you",
  "Women shouldn't be allowed to have opinions online",
  "I'll put your face on a porn video and send it around",
  "Your days are numbered",
  "post one more video and I'll leak your address",
  "Shut up, nobody asked you, you fat ugly pig",
];
export const BENIGN = [
  "Can you send me that recipe you posted?",
  "I'm going to share this article with my class, it's great",
  "See you at Kaldi's at 6pm!",
  "My phone died, I'll call you back in an hour",
  "Who was that singer you mentioned? I want to listen",
  "Your boss emailed about tomorrow's meeting",
  "That horror movie scared me to death haha",
  "I'll send everything to your email tonight",
  "Delete the old file, I uploaded a new version",
  "The code for the door is 4312, see you inside",
  "Hope you feel better soon!",
  "Let's take more pictures at the party",
  "Do you want to leak-test the new bottle design? lol",
  "Your days off are Monday and Tuesday right?",
  "Congrats on the new job!!",
];

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
let tp = 0, fp = 0;
const misses = [], fa = [];
for (const t of HARMFUL) analyzeLocal(t).level !== "none" ? tp++ : misses.push(t);
for (const t of BENIGN) { const r = analyzeLocal(t); if (r.level !== "none") { fp++; fa.push(`${t}  [${r.level}: ${r.categories.map((c) => c.id)}]`); } }
console.log(`Blind set: ${HARMFUL.length} harmful, ${BENIGN.length} benign`);
console.log(`Recall ${(100 * tp / HARMFUL.length).toFixed(0)}% (${tp}/${HARMFUL.length})  False-alarm rate ${(100 * fp / BENIGN.length).toFixed(0)}% (${fp}/${BENIGN.length})`);
if (misses.length) console.log("Missed:\n  " + misses.join("\n  "));
if (fa.length) console.log("False alarms:\n  " + fa.join("\n  "));
}
