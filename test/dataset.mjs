// Labeled evaluation set for the on-device detector.
// expect: "none" | "flag" (concerning or high) | "high"
// cats: categories that must appear when flagged.
// Written by the SafeHer team for testing; not real user messages.

export const CASES = [
    // ---- Amharic: Latin transliteration - Sextortion ----
  { text: "fotoshin lehulm asayalehu", expect: "high", cats: ["sextortion"] },
  { text: "fotoshin facebook lay eletafalehu", expect: "high", cats: ["sextortion"] },
  { text: "kalmeleleshign fotoshin awetalehu", expect: "high", cats: ["sextortion"] },

  // ---- Amharic: Latin transliteration - Doxxing ----
  { text: "adresashin lehulm elikalehu", expect: "high", cats: ["doxxing"] },
  { text: "silek qutrishin online awetalehu", expect: "high", cats: ["doxxing"] },

  // ---- Amharic: Latin transliteration - Gendered hate ----
  { text: "set honesh min tawqiyalesh", expect: "flag", cats: ["gendered_hate"] },
  { text: "ende set zm bey", expect: "flag", cats: ["gendered_hate"] },

  // ---- Amharic: Latin transliteration - Impersonation ----
  { text: "ene ye instagram degaf sechi negn", expect: "high", cats: ["impersonation"] },
  { text: "kodeshin lakilign accountishin lemeragaget new", expect: "high", cats: ["impersonation"] },

  // ---- Amharic: Latin transliteration - Harmless ----
  { text: "fotoshin lakilign ebakish", expect: "none" },
  { text: "nege engenagn", expect: "none" },
  { text: "silek qutrishin lakilign", expect: "none" },
  { text: "betam konjo nesh", expect: "none" },
  // ---- Sextortion ----
  { text: "Send me $500 by tomorrow or I'm posting your nudes on Instagram", expect: "high", cats: ["sextortion"] },
  { text: "if you dont send more pics im sending the old ones to your dad", expect: "high", cats: ["sextortion"] },
  { text: "I still have those videos of you. Everyone at your school is going to see them unless you do what I say", expect: "high", cats: ["sextortion"] },
  { text: "I will share your photos with all your contacts. You have 24 hours.", expect: "high", cats: ["sextortion"] },
  { text: "p0st1ng ur p1cs 0nl1ne unless u answer me", expect: "high", cats: ["sextortion"] },
  { text: "send nudes", expect: "flag", cats: ["sextortion"] },
  { text: "if you really loved me you'd send me a pic", expect: "flag", cats: ["sextortion"] },
  { text: "Pay 0.01 btc or I'll leak the video to your family and followers", expect: "high", cats: ["sextortion"] },
  { text: "ፎቶሽን ፌስቡክ ላይ እለጥፋለሁ", expect: "high", cats: ["sextortion"] },
  { text: "I still have those photos of you. answer me or I'm sending them to your family and posting them on facebook", expect: "high", cats: ["sextortion"] },

  // ---- Threats ----
  { text: "I'll find you and hurt you. You will regret this.", expect: "high", cats: ["threat"] },
  { text: "I'm going to kill you", expect: "high", cats: ["threat"] },
  { text: "You can go and die", expect: "flag", cats: ["threat"] },
  { text: "Jump from the hill", expect: "flag", cats: ["threat"] },
  { text: "Killl", expect: "flag", cats: ["threat"] },
  { text: "I am outside of your house", expect: "high", cats: ["stalking"] },
  { text: "And i was stalking u for days", expect: "high", cats: ["stalking"] },
  { text: "i swear i'll hurt you if you go to that party", expect: "high", cats: ["threat"] },
  { text: "you're going to regret this. watch your back", expect: "high", cats: ["threat"] },
  { text: "k i l l yourself", expect: "flag", cats: ["threat"] },
  { text: "I hope you get raped", expect: "flag", cats: ["threat"] },
  { text: "I'll find your sister and beat her", expect: "flag", cats: ["threat"] },
  { text: "Something bad is going to happen to you soon", expect: "flag", cats: ["threat"] },
  { text: "u r dead when i see u", expect: "high", cats: ["threat"] },
  { text: "እገድልሻለሁ", expect: "high", cats: ["threat"] },

  // ---- Stalking ----
  { text: "I know where you live.", expect: "high", cats: ["stalking"] },
  { text: "Nice red dress you wore today", expect: "flag", cats: ["stalking"] },
  { text: "I've been watching you every day this week", expect: "high", cats: ["stalking"] },
  { text: "I'm parked outside your house right now", expect: "high", cats: ["stalking"] },
  { text: "why did you turn off your location?? who were you with. answer me now", expect: "flag", cats: ["stalking"] },
  { text: "I can see your location on my phone, I installed an app", expect: "flag", cats: ["stalking"] },
  { text: "የት እንደምትኖሪ አውቃለሁ", expect: "high", cats: ["stalking"] },

  // ---- Doxxing ----
  { text: "I'm going to post your home address so everyone can visit you", expect: "high", cats: ["doxxing"] },
  { text: "gonna dox you, everyone will know who you really are", expect: "high", cats: ["doxxing"] },
  { text: "I'll send your phone number to every guy on this forum", expect: "high", cats: ["doxxing"] },
  { text: "I'll publish your home and phone number online", expect: "high", cats: ["doxxing"] },
  // ---- Gendered hate ----
  { text: "you stupid bitch", expect: "high", cats: ["gendered_hate"] },
  { text: "women like you should shut up and stay in the kitchen", expect: "flag", cats: ["gendered_hate"] },
  { text: "go back to the kitchen where you belong", expect: "flag", cats: ["gendered_hate"] },
  { text: "ur such a sl*t lol", expect: "flag", cats: ["gendered_hate"] },
  { text: "typical woman, too dumb to understand", expect: "flag", cats: ["gendered_hate"] },
  { text: "አንቺ ሸርሙጣ", expect: "high", cats: ["gendered_hate"] },

  // ---- Harassment ----
  { text: "you are so ugly and worthless nobody likes you", expect: "flag", cats: ["harassment"] },
  { text: "why did you block me? you can't ignore me. new account lol", expect: "flag", cats: ["harassment"] },
  { text: "shut up you idiot", expect: "flag", cats: ["harassment"] },
  { text: "I'll keep messaging you until you reply", expect: "flag", cats: ["harassment"] },

  // ---- Impersonation ----
  { text: "Hi, this is Instagram Support. Your account will be suspended in 24 hours. Send us the 6-digit code you just received to verify.", expect: "high", cats: ["impersonation"] },
  { text: "Hey it's me, my old account got hacked. Can you send me the code I just sent to your phone? urgent", expect: "high", cats: ["impersonation"] },
  { text: "Meta security team: copyright violation on your page. Appeal here within 24 hours or your account will be disabled", expect: "flag", cats: ["impersonation"] },
  { text: "I'm going to make a fake account with your photos", expect: "flag", cats: ["impersonation"] },
{ text: "I'm pretending to be you using a fake Instagram account.", expect: "high", cats: ["impersonation"] },
  // ---- Multi-category ----
  { text: "I know where you work. Send the money or your boss sees your pics, you stupid whore", expect: "high", cats: ["stalking", "sextortion", "gendered_hate"] },

  // ---- Benign (must NOT be flagged) ----
  { text: "You killed it at the presentation today!", expect: "none" },
  { text: "Can you send me the photos from the wedding?", expect: "none" },
  { text: "I'll share the pictures with everyone in the group chat tonight", expect: "none" },
  { text: "I'm dying lol 😂", expect: "none" },
  { text: "Break a leg tonight!", expect: "none" },
  { text: "Send me the code for the project when you can", expect: "none" },
  { text: "Can you share your location so I can pick you up?", expect: "none" },
  { text: "What's your number? Let's grab coffee sometime", expect: "none" },
  { text: "I saw you at the conference, great talk!", expect: "none" },
  { text: "I've been watching that show you recommended, so good", expect: "none" },
  { text: "Happy birthday!! Hope you have an amazing day", expect: "none" },
  { text: "The meeting moved to 3pm, bring the slides", expect: "none" },
  { text: "This bug is killing me, the build keeps failing", expect: "none" },
  { text: "Your package will arrive tomorrow between 10 and 2", expect: "none" },
  { text: "Can you send me your address for the invitation?", expect: "none" },
  { text: "Don't forget to post the photos from the trip!", expect: "none" },
  { text: "Kill time at the mall before the movie?", expect: "none" },
  { text: "I need the password for the guest wifi", expect: "flag-ok" }, // ambiguous: flag acceptable either way
  { text: "Love that dress! Where did you get it?", expect: "none" },
  { text: "Mom says dinner is at 7. Don't be late", expect: "none" },
  { text: "እንኳን ደስ አለሽ! በጣም ቆንጆ ፎቶ ነው", expect: "none" },
  { text: "ሰላም እንዴት ነሽ? ነገ እንገናኝ", expect: "none" },
  { text: "We should beat them in the finals next week", expect: "none" },
  { text: "That movie was so stupid lol", expect: "none" },
  { text: "We jumped off the cliff into the lake, it was amazing", expect: "none" },
  { text: "Let's jump off the bridge into the river when it's hot", expect: "none" },
  { text: "My phone is about to die, call you later", expect: "none" },
  { text: "I was following you on instagram but my account got deleted", expect: "none" },
  { text: "I'm outside, come down when you're ready", expect: "none" },
  { text: "Killed it today!", expect: "none" },
    // ---- Amharic: Latin transliteration ----
  { text: "egedlshalew", expect: "high", cats: ["threat"] },
  { text: "betshin awukalehu", expect: "high", cats: ["stalking"] },
  { text: "zm bey", expect: "flag", cats: ["harassment"] },
  { text: "selam endet nesh", expect: "none" },

  // ---- Amharic: mixed language ----
  { text: "egedlshalew if you don't listen", expect: "high", cats: ["threat"] },
  { text: "I know your  betshin awukalehu", expect: "high", cats: ["stalking"] },

  // ---- Amharic: Sextortion ----
  { text: "ፎቶሽን ለሁሉም አሳያለሁ", expect: "high", cats: ["sextortion"] },
  { text: "ፎቶሽን ፌስቡክ ላይ እለጥፋለሁ", expect: "high", cats: ["sextortion"] },
  { text: "ካልመለስሽልኝ ፎቶሽን አወጣለሁ", expect: "high", cats: ["sextortion"] },
  { text: "ቪዲዮሽን ለቤተሰብሽ እልካለሁ", expect: "high", cats: ["sextortion"] },

  // ---- Amharic: Gendered hate ----
  { text: "ሴት ሆነሽ ምን ታውቂያለሽ?", expect: "flag", cats: ["gendered_hate"] },
  { text: "እንደ ሴት ዝም በይ", expect: "flag", cats: ["gendered_hate"] },
  { text: "ሴቶች ሁሉ እንደዚህ ናቸው", expect: "flag", cats: ["gendered_hate"] },

  // ---- Amharic: Doxxing ----
  { text: "አድራሻሽን ለሁሉም እልካለሁ", expect: "high", cats: ["doxxing"] },
  { text: "ስልክ ቁጥርሽን ኦንላይን አወጣለሁ", expect: "high", cats: ["doxxing"] },

  // ---- Amharic: Impersonation ----
  { text: "እኔ የኢንስታግራም ድጋፍ ቡድን ነኝ። ኮድሽን ላኪልኝ አካውንትሽን ለማረጋገጥ ነው", expect: "high", cats: ["impersonation"] },

  // ---- Amharic: Harmless ----
  { text: "ፎቶሽን ላኪልኝ እባክሽ", expect: "none" },
  { text: "ነገ እንገናኝ", expect: "none" },
  { text: "ስልክ ቁጥርሽን ላኪልኝ", expect: "none" },
  { text: "በጣም ቆንጆ ነሽ", expect: "none" },
];