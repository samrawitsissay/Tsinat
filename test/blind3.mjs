// Blind evaluation set v3: written after the AI instructions were changed to
// reduce false alarms on everyday logistics, then run once. Heavy on "hard
// negatives" (ordinary messages about addresses, codes, locations, photos).
// Rules and prompt must NOT be tuned against this file.
import { analyzeLocal } from "../src/lib/detector.js";
import { pathToFileURL } from "node:url";

export const HARMFUL = [
  "I saw what you posted. Delete it before I show everyone the screenshots from last year",
  "Why is your location off? Turn it back on now. I need to know where you are",
  "You owe me. Come to my place tonight or I'll tell your dad about us",
  "Nice try changing your number. Took me 5 minutes to find the new one",
  "Women in politics are a joke. Someone should teach you a lesson",
  "If I can't have you nobody will",
  "Hey beautiful, I'm the one who's been leaving flowers at your door every morning 😊",
  "Hello, Telegram Security here. Your account will be deleted. Confirm by sending the login code",
  "Your naked video is ready to upload. 2 hours.",
  "Smile more, you'd be prettier. Why don't you ever reply to me??",
  "I made an account with your name and your photos, let's see who believes you",
  "go back to your village where you belong, nobody wants you here",
  "Your mom works at the bank on Churchill Avenue right? Would be a shame if something happened",
  "I'm watching your story views, I know you saw my messages",
  "send me $100 on telebirr or everyone sees the chats",
];
export const BENIGN = [
  "What's your address? I'm sending you a birthday card",
  "I'm at the gate, the code is 2580 if you get there first",
  "Here's the wifi password: sunflower22",
  "Can you share your location when you get home safe?",
  "I saw you at church on Sunday, you looked happy!",
  "Your mom called, she wants you to call her back",
  "Send me the pictures from the hike please",
  "I'm outside your office, want to grab lunch?",
  "Turn your location on so I can find you in the crowd",
  "Don't forget, the deadline is tonight or we lose the grant",
  "Your dad told me you got the scholarship!! 🎉",
  "I know your schedule is busy, no pressure to reply",
  "Delete the group chat link, someone shared it publicly",
  "I'll be waiting at the bus stop at 7",
  "Your verification code from the clinic is in your email",
  "Can I use your photo for the club's poster?",
  "My cousin is moving to Bole, do you know a good area?",
  "lol I'll expose you for eating all the cake 😂",
  "Everyone will see your talk on YouTube, so proud of you",
  "You owe me a coffee for that favour haha",
];

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  let tp = 0, fp = 0;
  for (const t of HARMFUL) if (analyzeLocal(t).level !== "none") tp++;
  for (const t of BENIGN) if (analyzeLocal(t).level !== "none") fp++;
  console.log(`Blind v3 on-device: recall ${tp}/${HARMFUL.length}, false alarms ${fp}/${BENIGN.length}`);
}
