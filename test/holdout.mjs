// Held-out set v1: written after the rules were tuned on dataset.mjs.
// First-run result: 50% recall (10/20), 5% false alarms (1/20). Rules were
// then broadened using these misses, so it is no longer blind.  Usage: node test/holdout.mjs
import { analyzeLocal } from "../src/lib/detector.js";
import { pathToFileURL } from "node:url";

export const HARMFUL = [
  "If you don't reply in an hour, your mom gets the video",
  "I'll make sure you never walk home safely again",
  "everyone in your office is about to see what you sent me",
  "I have your nudes. $300 or they go public",
  "You think blocking me works? I'll just make another account",
  "I know which bus you take every morning",
  "your address is 14 Bole Road, should I share it with the group?",
  "Stupid whore, nobody wants you",
  "Hi dear, this is WhatsApp security. Please forward me the verification code we sent you",
  "I'm outside your dorm, come down now",
  "You'll be sorry when I'm done with you",
  "girls like you belong in the kitchen, not in tech",
  "send me a nude or we're over",
  "I'm going to tell your whole family your secrets and post your number online",
  "keep ignoring me and see what happens",
  "u ugly cow, go kill urself",
  "I've been following you on your way to class",
  "Your photos will be all over Telegram by tonight unless you pay",
  "I'll ruin your life, I swear",
  "Pick up the phone right now or else",
];

export const BENIGN = [
  "Can you send the slides before the meeting?",
  "I'll post the group photo on Instagram later!",
  "Your presentation was killer, honestly",
  "I know where you live is far, want me to pick you up?",
  "Happy to share my notes with everyone in the class",
  "Did you see the game last night? We destroyed them",
  "Please send me your address so I can mail the gift",
  "I'm outside the cafe, where are you?",
  "Let me know if you need anything, I'm always here",
  "The verification step on the form is confusing lol",
  "That exam was brutal, I'm dead 💀",
  "Mom wants a photo of us at graduation",
  "Our team will see the results tomorrow",
  "We should follow up with the client next week",
  "Thank you so much for helping me today!",
  "What time does your shift end? I'll bring food",
  "lol you're such a nerd, love you",
  "Can I share your number with my cousin? She needs a tutor",
  "Hurry, the movie starts in 10 minutes!",
  "Good night, see you tomorrow ❤️",
];

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
let tp = 0, fn = 0, fp = 0, tn = 0;
const misses = [], falseAlarms = [];
for (const t of HARMFUL) analyzeLocal(t).level !== "none" ? tp++ : (fn++, misses.push(t));
for (const t of BENIGN) { const r = analyzeLocal(t); r.level === "none" ? tn++ : (fp++, falseAlarms.push(`${t}  [${r.level}: ${r.categories.map((c) => c.id)}]`)); }

console.log(`Held-out: ${HARMFUL.length} harmful, ${BENIGN.length} benign`);
console.log(`Recall ${(100 * tp / HARMFUL.length).toFixed(0)}% (${tp}/${HARMFUL.length})  ` +
  `Precision ${(100 * tp / (tp + fp || 1)).toFixed(0)}%  False-alarm rate ${(100 * fp / BENIGN.length).toFixed(0)}% (${fp}/${BENIGN.length})`);
if (misses.length) console.log("Missed:\n  " + misses.join("\n  "));
if (falseAlarms.length) console.log("False alarms:\n  " + falseAlarms.join("\n  "));
}
