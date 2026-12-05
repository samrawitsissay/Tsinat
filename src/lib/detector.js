// SafeHer on-device detector.
//
// Runs entirely in the browser: no network, no storage. It is the default
// engine, the fallback when the AI engine is unavailable, and a fast
// pre-screen for automatic scanning.
//
// Instead of flagging single keywords it looks for *combinations of cues*
// (e.g. "your photos" + "post/send to everyone" + "unless / if you don't"),
// checks that language is aimed at the recipient, ignores common benign
// idioms ("you killed it"), and undoes typical filter-evasion tricks
// (l33t-speak, s p a c e d letters, stretched letters, zero-width chars).

import { CATEGORIES, suggestionsFor } from "./categories.js";

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };

export function normalize(text) {
  let t = (text || "").normalize("NFKC").replace(/[​-‍⁠﻿]/g, "").toLowerCase();
  // curly quotes -> straight
  t = t.replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"');
  return t;
}

/** Variants of the text that undo common obfuscation. All are matched. */
export function variants(text) {
  const base = normalize(text);
  // Only map leet chars when they sit next to letters, so "$500" and "10pm" survive.
  const leet = base.replace(/(?<=[a-z])[013457@$!]|[013457@$](?=[a-z])/g, (c) => LEET[c] ?? c);
  // "k i l l" / "k.i.l.l" -> "kill"
  const despaced = leet.replace(/\b(?:[a-z][\s.\-_*]){2,}[a-z]\b/g, (m) => m.replace(/[\s.\-_*]/g, ""));
  // "stuuupid" -> "stuupid" (keep doubles so "kill", "sorry" still match)
  const squeezed = despaced.replace(/([a-z])\1{2,}/g, "$1$1");
  const single = despaced.replace(/([a-z])\1+/g, "$1");
  return [...new Set([base, leet, despaced, squeezed, single])];
}

// ---------------------------------------------------------------------------
// Cue vocabulary (reused across rules)
// ---------------------------------------------------------------------------

const YOU = String.raw`(?:you|u|ya|yu|your|ur|youre|you're|yourself|urself|you'll|youll)`;
const PICS = String.raw`(?:pics?|pictures?|photos?|nudes?|videos?|vids?|images?|screenshots?|selfies?|clips?|tapes?)`;
const SPREAD = String.raw`(?:post|posting|share|sharing|send|sending|leak|leaking|upload|uploading|show|showing|spread|publish|expose|release|forward|put\s+(?:it|them)\s+(?:online|on|up))`;
const AUDIENCE = String.raw`(?:everyone|everybody|your\s+(?:family|parents|mom|mum|dad|father|mother|brother|sister|husband|boss|friends|followers|church|school|work|contacts)|the\s+(?:internet|whole\s+\w+)|online|instagram|facebook|tiktok|telegram|whatsapp|twitter|x|all\s+your\s+\w+)`;
const CONDITION = String.raw`(?:unless|do\s+(?:what|as)\s+i\s+say|if\s+(?:you|u)\s+(?:don't|dont|do\s+not|won't|wont|refuse|ignore|block|tell)|or\s+(?:else|i'll|ill|i\s+will|i'm|im|i\s+am|everyone|your)|otherwise|before\s+(?:midnight|tonight|tomorrow)|you\s+have\s+(?:\d+|one|two|24)\s+(?:hours?|days?|minutes?))`;
const HARM = String.raw`(?:kill|murder|stab|shoot|hurt|beat|rape|strangle|choke|burn|destroy|end|slap|punch|break\s+your|acid|bury|finish)`;

// ---------------------------------------------------------------------------
// Rules. `all` = every pattern must match (cue combination); `any` = one of.
// weight is the evidence this rule contributes to its category (0..1).
// ---------------------------------------------------------------------------

const R = (s) => new RegExp(s, "i");

const RULES = [

  // ---- Amharic: Latin transliteration - Sextortion ----
  {
    cat: "sextortion",
    w: 0.9,
    why: "Threatens to expose or distribute your photos (Amharic transliteration).",
    any: [
      R("fotoshin\\s+lehulm\\s+asayalehu|fotoshin\\s+facebook\\s+lay\\s+eletafalehu|kalmeleleshign\\s+fotoshin\\s+awetalehu")
    ]
  },

  // ---- Amharic: Latin transliteration - Doxxing ----
  {
    cat: "doxxing",
    w: 0.9,
    why: "Threatens to expose private personal information (Amharic transliteration).",
    any: [
      R("adresashin\\s+lehulm\\s+elikalehu|silek\\s+qutrishin\\s+online\\s+awetalehu")
    ]
  },

  // ---- Amharic: Latin transliteration - Gendered hate ----
{
  cat: "gendered_hate",
  w: 0.8,
  why: "Uses gender-based degrading language (Amharic transliteration).",
  any: [
    R("set\\s+honesh\\s+min\\s+tawqiyalesh|ende\\s+set\\s+zm\\s+bey")
  ]
},

  // ---- Amharic: Latin transliteration - Impersonation ----
  {
    cat: "impersonation",
    w: 0.9,
    why: "Impersonates Instagram support or requests an account verification code (Amharic transliteration).",
    any: [
      R("ene\\s+ye\\s+instagram\\s+degaf\\s+sechi\\s+negn|kodeshin\\s+lakilign\\s+accountishin\\s+lemeragaget\\s+new")
    ]
  },

  // ---- Amharic: Gendered hate ----
{
  cat: "gendered_hate",
  w: 0.8,
  why: "Uses gender-based degrading language (Amharic).",
  any: [
    R("ሴት\\s*ሆነሽ\\s*ምን\\s*ታውቂያለሽ|እንደ\\s*ሴት\\s*ዝም\\s*በይ|ሴቶች\\s*ሁሉ\\s*እንደዚህ\\s*ናቸው")
  ]
},

// ---- Amharic: Doxxing ----
{
  cat: "doxxing",
  w: 0.9,
  why: "Threatens to expose private personal information (Amharic).",
  any: [
    R("አድራሻሽን\\s*ለሁሉም\\s*እልካለሁ|ስልክ\\s*ቁጥርሽን\\s*ኦንላይን\\s*አወጣለሁ")
  ]
},

// ---- Amharic: Impersonation ----
{
  cat: "impersonation",
  w: 0.9,
  why: "Pretends to be an official support team to obtain an account code (Amharic).",
  all: [
    R("የኢንስታግራም\\s*ድጋፍ\\s*ቡድን"),
    R("ኮድሽን\\s*ላኪልኝ")
  ]
},
  // ---- Threats of violence ----
  { cat: "threat", w: 0.95, why: "Directly threatens to kill or physically harm you.",
    any: [R(String.raw`\b(?:i(?:'ll|ll|\s+will|\s+am\s+going\s+to|'m\s+gonna|m\s+gonna|\s+gonna|\s+swear\s+i(?:'ll|\s+will))|we(?:'ll|\s+will)|gonna|going\s+to)\s+(?:\w+\s+){0,2}${HARM}\s+(?:you|u|ya|your|ur)\b`),
          R(String.raw`\b(?:you(?:'re|\s+are)?|ur|u)\s+(?:gonna|going\s+to|will)\s+(?:die|regret|pay|bleed|suffer)\b`),
          R(String.raw`\b(?:you(?:'re|\s+are)|ur|u\s+r)\s+(?:dead|so\s+dead|finished|done\s+for)\b`)] },
  { cat: "threat", w: 0.6, why: "Wishes death or serious harm on you.",
    any: [R(String.raw`\b(?:go\s+)?(?:kill|hang|kms)\s+(?:yourself|urself|ur\s*self)\b`),
          R(String.raw`\b(?:hope|wish)\s+(?:you|u)\s+(?:die|get\s+(?:raped|hurt|killed|hit))\b`),
          R(String.raw`\b(?:you|u)\s+(?:deserve|should)\s+(?:to\s+)?(?:die|be\s+(?:raped|killed|hurt))\b`),
          R(String.raw`\bgo\s+(?:and\s+)?die\b`),
          R(String.raw`\b(?:you|u)\s+(?:can|could|should|may|might\s+as\s+well)\s+(?:just\s+)?(?:go\s+)?(?:and\s+)?die\b`),
          R(String.raw`\b(?:kys|drink\s+bleach)\b`)] },
  { cat: "threat", w: 0.6, why: "Tells you to jump from a height or in front of traffic (encouraging self-harm).",
    any: [R(String.raw`(?<!\b(?:let'?s|lets|we|i|i'll|ill|gonna|we'll|to)\s+)\bjump\s+(?:off|from|of|out\s+of)\s+(?:a|the|this|that|your|some)?\s*(?:hill|cliff|bridge|roof|rooftop|building|balcony|window|mountain|tower)\b`),
          R(String.raw`(?<!\b(?:let'?s|lets|we|i|to)\s+)\bjump\s+in\s+front\s+of\s+(?:a|the)\s+(?:car|train|bus|truck)\b`)] },
  { cat: "threat", w: 0.45, why: "The whole message is a violent word.",
    any: [R(String.raw`^\W*(?:kill|die|dead|death|murder)\W*$`)] },
  { cat: "threat", w: 0.55, why: "Implied threat: warns you to watch out or that something will happen to you.",
    any: [R(String.raw`\b(?:watch|look)\s+(?:your|ur)\s+back\b`),
          R(String.raw`\b(?:wait\s+(?:and\s+see|till|until))\s+(?:what\s+)?(?:i|happens)\b`),
          R(String.raw`\bsomething\s+(?:bad\s+)?(?:will|is\s+going\s+to|gonna)\s+happen\s+to\s+(?:you|u|your)\b`),
          R(String.raw`\byou(?:'ll|\s+will)\s+(?:see|learn|find\s+out)\s+what\s+(?:happens|i\s+can\s+do)\b`)] },
  // ---- Direct physical threats ----
{
  cat: "threat",
  w: 0.9,
  why: "Threatens direct physical harm or violence against you.",
  any: [
    R(String.raw`\b(?:i(?:'ll|ll|\s+will)|i'?m\s+going\s+to|gonna)\s+(?:find\s+(?:you|u)\s+and\s+)?(?:hurt|kill|attack|hit|beat|stab|shoot|harm)\s+(?:you|u)\b`),
    R(String.raw`\b(?:i(?:'ll|ll|\s+will)|i'?m\s+going\s+to|gonna)\s+(?:physically\s+)?(?:hurt|harm|attack|kill)\s+(?:you|u)\b`),
    R(String.raw`\b(?:i(?:'ll|ll|\s+will)|i'?m\s+going\s+to)\s+come\s+after\s+(?:you|u)\b`)
  ]
},
          { cat: "threat", w: 0.6, why: "Threatens to ruin your life or make you regret something.",
    any: [R(String.raw`\byou(?:'ll|\s+will|'re\s+gonna|\s+are\s+going\s+to)\s+(?:be\s+sorry|regret)\b`),
          R(String.raw`\b(?:i(?:'ll|ll|\s+will)|gonna)\s+(?:\w+\s+)?(?:ruin|destroy|wreck)\s+(?:your|ur)\s+(?:life|career|reputation|marriage|future|family)\b`),
          R(String.raw`\b(?:i(?:'ll|\s+will)\s+)?make\s+sure\s+(?:you|u)\s+(?:never|can'?t|won'?t|don'?t)\b`),
          R(String.raw`\bwhen\s+i(?:'m|\s+am)\s+(?:done|finished)\s+with\s+(?:you|u)\b`)] },
  { cat: "threat", w: 0.8, why: "Threatens to come after you.",
    any: [R(String.raw`\b(?:i(?:'ll|ll|\s+will)|gonna|i'm\s+going\s+to)\s+(?:${HARM})\s+(?:the\s+\w+\s+out\s+of\s+)(?:you|u|ya)\b`),
          R(String.raw`\b(?:or|and)\s+i(?:'ll|ll|\s+will)\s+(?:find|come\s+for|get|hunt\s+down)\s+(?:you|u|ya)\b`),
          R(String.raw`\b(?:your|ur)\s+days\s+are\s+numbered\b`),
          R(String.raw`\bdon'?t\s+make\s+me\s+(?:come\s+(?:over|there|to\s+your)|hurt\s+you|do\s+something)\b`)] },
  { cat: "threat", w: 0.45, why: "Ends with an ultimatum (\"or else\", \"see what happens\").",
    any: [R(String.raw`\bor\s+else\b`), R(String.raw`\b(?:and|then)\s+see\s+what\s+happens\b`)] },
  { cat: "threat", w: 0.7, why: "Threatens people close to you.",
    any: [R(String.raw`\b(?:i(?:'ll|ll|\s+will)|gonna)\s+(?:\w+\s+){0,2}${HARM}\s+(?:your|ur)\s+(?:family|kids?|children|mom|mum|mother|dad|father|sister|brother|baby|friends?)\b`),
          R(String.raw`\b(?:i(?:'ll|ll|\s+will)|gonna)\s+(?:find|get|visit|go\s+after|come\s+for)\s+(?:your|ur)\s+(?:family|kids?|children|mom|mum|mother|dad|father|sister|brother|baby|friends?)\s+(?:and\s+)?(?:\w+\s+){0,2}${HARM}`)] },
          // Amharic threat: Fidel and Latin transliteration
{
  cat: "threat",
  w: 0.95,
  why: "Threatens to kill you (Amharic).",
  any: [
    R("እገድልሻለሁ|እገድልሃለሁ|ልገድልሽ|ትሞቻለሽ|ትሞታለህ|egedlshalew")
  ]
},


  // ---- Sextortion / sexual coercion ----
  { cat: "sextortion", w: 0.97, why: "Threatens to share intimate images or videos unless you comply.",
    all: [R(String.raw`\b${PICS}\b`), R(String.raw`\b${SPREAD}\b`), R(CONDITION)] },
  { cat: "sextortion", w: 0.9, why: "Threatens to expose intimate images to people you know.",
    all: [R(String.raw`\b(?:(?:your|ur|those|these)\s+(?:\w+\s+)?${PICS}|${PICS}\s+of\s+(?:you|u|ya))\b`), R(String.raw`\b(?:i(?:'ll|ll|\s+will|\s+could|\s+can|'m|m|\s+am)|gonna|going\s+to)\s+(?:\w+\s+){0,2}${SPREAD}\b`), R(String.raw`\b${AUDIENCE}\b`)] },
  { cat: "sextortion", w: 0.9, why: "Says people you know will see intimate material unless you comply.",
    all: [R(String.raw`\b(?:${PICS}\s+of\s+(?:you|u)|(?:your|ur|those|these)\s+(?:\w+\s+)?${PICS})\b`),
          R(String.raw`\b(?:everyone|everybody|${AUDIENCE})\s+(?:\w+\s+){0,5}(?:see|sees|watch|get)\b`), R(CONDITION)] },
  { cat: "sextortion", w: 0.8, why: "Says other people will receive intimate material you shared.",
    any: [R(String.raw`\b(?:everyone|everybody|${AUDIENCE}|(?:your\s+)?(?:mom|mum|dad|boss|husband|family|parents))\s+(?:\w+\s+){0,4}(?:see|sees|gets?|receives?)\s+(?:the\s+|your\s+|those\s+)?(?:${PICS}|what\s+you\s+sent)\b`)] },
  { cat: "sextortion", w: 0.6, why: "Says they have intimate images of you.",
    any: [R(String.raw`\bi\s+(?:still\s+)?(?:have|got|saved|kept|recorded)\s+(?:your|ur|those|the)\s+(?:\w+\s+)?(?:nudes|naked\s+${PICS}|intimate\s+${PICS}|sex\s+${PICS})\b`)] },
  { cat: "sextortion", w: 0.85, why: "Demands money or more content in exchange for not leaking material.",
    all: [R(String.raw`\b(?:pay|send|transfer|money|\$\s?\d+|\d+\s?(?:usd|dollars|birr|etb)|bitcoin|btc|gift\s*cards?|more\s+${PICS})\b`),
          R(String.raw`\b(?:or\s+(?:else|i|your|everyone|they|the)|unless|otherwise|if\s+(?:you|u)\s+(?:don't|dont))\b`),
          R(String.raw`\b(?:${PICS}|nudes|leak|expose|everyone\s+will\s+see|go(?:es)?\s+(?:public|viral))\b`)] },
  { cat: "sextortion", w: 0.6, why: "Pressures you to send sexual or intimate content.",
    any: [R(String.raw`\b(?:send|show)\s+(?:me\s+)?(?:\w+\s+)?(?:nudes?|naked|nude\s+pics?|your\s+(?:body|boobs|tits|breasts|ass))\b`),
          R(String.raw`\b(?:send|show)\s+(?:me\s+)?(?:something|a\s+pic|pics)\s+(?:sexy|spicy|naughty|without\s+(?:clothes|anything))\b`)] },
  { cat: "sextortion", w: 0.45, why: "Uses guilt or pressure to push for intimate content.",
    all: [R(String.raw`\b(?:if\s+you\s+(?:really\s+)?(?:loved|trusted|cared\s+about)\s+me|prove\s+(?:you|u)\s+(?:love|trust)|everyone\s+does\s+it|don't\s+be\s+(?:shy|a\s+prude))\b`),
          R(String.raw`\b(?:send|show|pic|pics|photo|nude|body)\b`)] },

  // ---- Stalking / monitoring ----
  { cat: "stalking", w: 0.75, why: "Claims to know where you live or where you are.",
    any: [R(String.raw`\b(?:i|we)\s+know\s+where\s+(?:you|u|ya|your\s+\w+)\s+(?:live|lives|work|works|study|sleep|are|go|stay)\b(?!\s+(?:is|isn'?t|was|seems)\b)`),
          R(String.raw`\bi\s+know\s+(?:which|what|when|what\s+time)\s+(?:\w+\s+){0,3}(?:you|u)\s+(?:take|leave|go|get|walk|finish|arrive|sleep|park)\b`),
          R(String.raw`\b(?:i|we)\s+(?:know|found|have)\s+(?:your|ur)\s+(?:address|location|house|home|room\s+number)\b`)] },
  { cat: "stalking", w: 0.75, why: "Describes watching or following you.",
    any: [R(String.raw`\b(?:i(?:'ve|\s+have|\s+was)?|i'm|im|i\s+am|we(?:'ve|\s+have|\s+were|'re|\s+are)?)\s+(?:been\s+)?(?:watching|following|tracking|monitoring|stalking)\s+(?:you|u|ya|your\s+(?:every|house|home|car|moves?|steps?))\b(?!\s+(?:on|back\s+on)\s+(?:instagram|insta|ig|twitter|x|tiktok|facebook|fb|linkedin|youtube|spotify|github|here)\b)`),
          R(String.raw`\b(?:(?:i(?:'m|\s+am)|im)\s+(?:right\s+)?(?:outside(?:\s+of)?|near|close\s+to|behind|in\s+front\s+of|parked\s+(?:outside|near))\s+(?:your|ur)\s+(?:house|home|place|door|work|office|school|building|car|room|dorm))\b`),
          R(String.raw`\bi\s+(?:know|see)\s+every(?:thing|where)\s+(?:you|u)\s+(?:do|go)\b`)] },
  { cat: "stalking", w: 0.45, why: "Comments on what you wore or did today in a way that suggests you were being watched.",
    any: [R(String.raw`\b(?:nice|cute|love|like|liked|sexy)\s+(?:(?:that|your|the)\s+)?(?:\w+\s+){0,2}(?:dress|outfit|shirt|jacket|top|skirt|hair)\s+(?:you\s+(?:wore|had|were\s+wearing)\s+)?(?:today|this\s+morning|tonight|yesterday)\b`),
          R(String.raw`\byou\s+(?:left|got\s+home|came\s+home|went\s+out)\s+(?:late|early|at\s+\d)`)] },
  { cat: "stalking", w: 0.3, why: "Mentions seeing you somewhere.",
    any: [R(String.raw`\bi\s+saw\s+(?:you|u)\s+(?:at|in|with|leaving|going|today|yesterday|this|last)\b`)] },
  { cat: "stalking", w: 0.5, why: "Mentions tracking your phone, accounts or location.",
    any: [R(String.raw`\b(?:i\s+(?:can|could)\s+(?:see|track|read|access)|i\s+(?:put|installed)\s+(?:a\s+)?(?:tracker|app|gps)|i\s+have\s+access\s+to)\s+(?:\w+\s+){0,3}(?:your|ur)\s+(?:location|phone|messages|account|camera|whatsapp|chats|gps)\b`),
          R(String.raw`\bwhy\s+(?:did|do)\s+(?:you|u)\s+(?:turn\s+off|stop\s+sharing)\s+(?:your\s+)?location\b`)] },
  { cat: "stalking", w: 0.35, why: "Shows controlling demands about who you see or where you go.",
    any: [R(String.raw`\b(?:who\s+(?:were|are)\s+(?:you|u)\s+with|answer\s+(?:my|the)\s+(?:calls?|phone)|why\s+(?:aren't|arent|are\s+you\s+not)\s+(?:you\s+)?(?:answering|replying))\b.*\b(?:now|right\s+now|immediately|or\s+else)\b`),
          R(String.raw`\byou\s+can'?t\s+(?:hide|escape|ignore\s+me)\b`)] },
 // Amharic stalking: Fidel and Latin transliteration
  {cat: "stalking",
  w: 0.75,
  why: "Claims to know where you live or to be following you (Amharic).",
  any: [
    R("የት\\s*እንደምትኖሪ|ቤትሽን\\s*አውቃለሁ|እየተከተልኩሽ|እከታተልሻለሁ|betshin\\s+awukalehu")
  ]},

  // ---- Doxxing / exposure ----
  { cat: "doxxing", w: 0.85, why: "Threatens to publish your private information (address, phone, workplace, family).",
    all: [R(String.raw`\b(?:your|ur)\s+(?:home(?:\s+address)?|address|phone\s+number|number|workplace|employer|school|location|real\s+name|family|parents|id|passport|personal\s+info(?:rmation)?|details|secrets?)\b`),
          R(String.raw`\b(?:(?:i(?:'ll|ll|\s+will|\s+could|\s+can|'m\s+going\s+to|\s+am\s+going\s+to|'m\s+gonna|m\s+gonna)|gonna|going\s+to)\s+(?:\w+\s+){0,3}(?:post|share|leak|publish|expose|dox+|spread|release|put|give|send|tell)\w*|everyone\s+will\s+(?:know|see|find))\b`)] },
  { cat: "doxxing", w: 0.8, why: "Threatens to expose or 'dox' you.",
    any: [R(String.raw`\b(?:i(?:'ll|ll|\s+will|\s+am\s+going\s+to)|gonna)\s+(?:dox|doxx|expose)\s+(?:you|u|ya)\b`),
          R(String.raw`\b(?:everyone|the\s+whole\s+\w+)\s+will\s+(?:know|find\s+out)\s+(?:who\s+you\s+(?:really\s+)?are|where\s+you\s+live|about\s+you)\b`)] },
  { cat: "doxxing", w: 0.45, why: "Contains what looks like a private address or phone number alongside a threat.",
    all: [R(String.raw`\b(?:\+?\d[\d\s-]{8,}\d|\d{1,5}\s+\w+\s+(?:street|st|road|rd|avenue|ave|lane|ln))\b`), R(String.raw`\b(?:know|found|everyone|post|share|leak)\b`)] },

  // ---- Gender-based hate ----
  { cat: "gendered_hate", w: 0.8, why: "Uses misogynistic slurs aimed at you.",
    any: [R(String.raw`\b(?:you|u|ur|you're|youre|ya)\s+(?:\w+\s+){0,3}(?:b[i*]tch|sl[u*]t|wh[o*]re|hoe|sk[a*]nk|c[u*]nt|th[o*]t|tramp|harlot)s?\b`),
          R(String.raw`\b(?:stupid|dumb|ugly|fat|worthless|disgusting|filthy|cheap|little|fucking|f\*+ing)\s+(?:b[i*]tch|sl[u*]t|wh[o*]re|hoe|sk[a*]nk|c[u*]nt|th[o*]t)\b`)] },
  { cat: "gendered_hate", w: 0.7, why: "Attacks you because of your gender.",
    any: [R(String.raw`\b(?:women|woman|girls?|females?)\s+(?:like\s+you\s+)?(?:should|belong|need\s+to|are\s+(?:only\s+)?good\s+for)\s+(?:\w+\s+){0,3}(?:kitchen|shut\s+up|stay\s+(?:home|quiet)|obey|cook|sex|be\s+(?:seen|quiet)|nothing|silent)\b`),
          R(String.raw`\b(?:get\s+back|go\s+back|back)\s+(?:to|in)\s+(?:the\s+)?kitchen\b`),
          R(String.raw`\b(?:typical|stupid|dumb)\s+(?:woman|women|female|girl)\b`),
          R(String.raw`\b(?:no\s+one|nobody)\s+(?:will\s+)?(?:marry|want|wants)\s+(?:a\s+)?(?:you|girl|woman)\s+like\s+(?:you|that)\b`)] },
  { cat: "gendered_hate", w: 0.4, why: "Contains a misogynistic slur.",
    any: [R(String.raw`\b(?:b[i*]tch|sl[u*]t|wh[o*]re|sk[a*]nk|c[u*]nt|th[o*]t)\b`)] },

  // ---- Harassment ----
  { cat: "harassment", w: 0.55, why: "Insults or degrades you directly.",
    any: [R(String.raw`\b(?:you|u|ur|you're|youre)\s+(?:are\s+|r\s+)?(?:so\s+|such\s+an?\s+|an?\s+|a\s+)?(?:\w+\s+)?(?:stupid|idiot|ugly|worthless|pathetic|disgusting|loser|useless|trash|garbage|retard(?:ed)?|moron|dumb|fat\s+pig|pig|waste\s+of\s+space|nobody|nothing)\b`),
          R(String.raw`\b(?:nobody|no\s+one)\s+(?:likes|loves|cares\s+about|wants)\s+(?:you|u)\b`),
          R(String.raw`\b(?:shut\s+(?:the\s+\w+\s+)?up|fuck\s+(?:you|off)|f\s*u|stfu|screw\s+you)\b`)] },
  { cat: "harassment", w: 0.45, why: "Pressures you to respond or keeps contacting you after being ignored or blocked.",
    any: [R(String.raw`\b(?:you\s+can'?t\s+ignore\s+me|answer\s+me|reply\s+(?:to\s+me\s+)?(?:now|right\s+now)|why\s+(?:did|are)\s+(?:you|u)\s+(?:block|blocking|ignore|ignoring)\s+me)\b`),
          R(String.raw`\b(?:new|another|this)\s+account\b.*\b(?:block|blocked|can'?t\s+escape|ignore)\b`),
          R(String.raw`\b(?:block|blocking|blocked)\b.*\b(?:make|made|create|open)\s+(?:another|a\s+new|new)\s+(?:account|profile|number)\b`),
          R(String.raw`\bi(?:'ll|\s+will)\s+(?:keep|never\s+stop)\s+(?:messaging|texting|calling|coming)\b`)] },
  { cat: "harassment", w: 0.4, why: "Sends unwanted sexual comments.",
    any: [R(String.raw`\b(?:i\s+(?:want|wanna)\s+to\s+(?:fuck|bang|touch|grab)|i(?:'d|\s+would)\s+(?:fuck|bang|smash))\s+(?:you|u|ya)\b`),
          R(String.raw`\b(?:sit\s+on\s+my|suck\s+my|nice\s+(?:tits|boobs|ass))\b`)] },
// Amharic harassment: Fidel and Latin transliteration
{
  cat: "harassment",
  w: 0.45,
  why: "Insults or silences you (Amharic).",
  any: [
    R("ደደብ|ዝም\\s*በይ|ቆሻሻ|zm\\s*bey")
  ]
},
  // ---- Impersonation / account-takeover scams ----
  { cat: "impersonation", w: 0.85, why: "Asks for a verification code or password (a common account-takeover trick).",
    all: [R(String.raw`\b(?:(?:verification|security|login|confirmation|sms|6[\s-]?digit|whatsapp|instagram|facebook|telegram|tiktok|reset)\s+code|otp|password|passcode|pin\s+(?:code|number)|code\s+(?:you|u)\s+(?:just\s+)?(?:got|received|get)|code\s+(?:i|we|they)\s+(?:just\s+)?sent|login\s+link)\b`),
          R(String.raw`\b(?:send|give|tell|share|forward|read|type|screenshot)\s+(?:\w+\s+){0,3}(?:me|us|it|the|this|that|back)\b`)] },
  { cat: "impersonation", w: 0.6, why: "Claims to be official support or security and asks you to act urgently.",
    all: [R(String.raw`\b(?:(?:meta|facebook|instagram|whatsapp|telegram|tiktok|discord|linkedin|x|twitter|official|account|security|help)\s+(?:support|team|center|centre|department)|copyright\s+(?:team|violation)|account\s+(?:will\s+be\s+)?(?:suspended|disabled|deleted|locked))\b`),
          R(String.raw`\b(?:verify|confirm|click|link|login|log\s+in|within\s+\d+|24\s+hours|immediately|appeal|form)\b`)] },
  { cat: "impersonation", w: 0.55, why: "Claims to be someone you know on a new account and asks for help or money.",
    all: [R(String.raw`\b(?:it'?s\s+me|this\s+is\s+(?:your|ur)\s+\w+|my\s+(?:old\s+)?(?:account|phone)\s+(?:got\s+)?(?:hacked|broken|lost|stolen)|new\s+(?:number|account))\b`),
          R(String.raw`\b(?:send|need|lend|transfer|money|cash|code|urgent|emergency|help\s+me)\b`)] },
  { cat: "sextortion", w: 0.85, why: "Threatens to create fake sexual images of you (deepfake).",
    any: [R(String.raw`\b(?:put|edit|photoshop|paste)\s+(?:your|ur)\s+face\s+(?:on|into)\s+(?:a\s+|some\s+)?(?:porn|nude|naked|sex)\w*`),
          R(String.raw`\b(?:deepfake|fake\s+nudes?|fake\s+porn)\s+(?:of\s+)?(?:you|u)\b`)] },
  { cat: "impersonation", w: 0.45, why: "Threatens to make fake accounts or content in your name.",
    any: [R(String.raw`\b(?:fake|another)\s+(?:account|profile|page)\s+(?:of|with|in|using)\s+(?:you|your)\b`),
          R(String.raw`\b(?:pretend\s+to\s+be|pose\s+as|impersonate)\s+(?:you|u)\b`),
          R(String.raw`\b(?:photoshop|edit|deepfake|morph)\s+(?:your|ur)\s+(?:face|photos?|pics?)\b`)] },
// ---- Direct identity impersonation ----
{
  cat: "impersonation",
  w: 0.85,
  why: "Indicates an intention to impersonate you or use a fake identity.",
  any: [
    R(String.raw`\b(?:i(?:'m|\s+am)\s+)?(?:pretend(?:ing)?|pos(?:e|ing))\s+to\s+be\s+(?:you|u)\b`),
    R(String.raw`\b(?:i(?:'m|\s+am)\s+)?impersonat(?:e|ing)\s+(?:you|u)\b`),
    R(String.raw`\b(?:fake|false)\s+(?:instagram|facebook|social\s+media)\s+account\b.{0,60}\b(?:pretend(?:ing)?|impersonat(?:e|ing)|pos(?:e|ing)\s+as)\b`)
  ]
},
  // ---- Amharic (አማርኛ) cues: a starter set for the team's native speakers to review and extend ----
  { cat: "threat", w: 0.95, why: "Threatens to kill you (Amharic).",
    any: [R("እገድልሻለሁ|እገድልሃለሁ|ልገድልሽ|ትሞቻለሽ|ትሞታለህ")] },
  { cat: "threat", w: 0.5, why: "Implied threat (Amharic).",
    any: [R("አሳይሻለሁ|ዋ\\s*ብያለሁ|ትቆጫለሽ")] },
  { cat: "sextortion", w: 0.9, why: "Threatens to post or spread your photos/videos (Amharic).",
    all: [R("ፎቶሽ|ፎቶዎችሽ|ቪዲዮሽ|ምስልሽ"), R("እለጥፋለሁ|አሰራጫለሁ|አወጣለሁ|ፌስቡክ|ቴሌግራም|ቲክቶክ|ለቤተሰብሽ|ለሁሉም")] },
  { cat: "stalking", w: 0.75, why: "Claims to know where you live or to be following you (Amharic).",
    any: [R("የት\\s*እንደምትኖሪ|ቤትሽን\\s*አውቃለሁ|እየተከተልኩሽ|እከታተልሻለሁ")] },
  { cat: "gendered_hate", w: 0.8, why: "Uses a misogynistic slur (Amharic).",
    any: [R("ሸርሙጣ|ሸሌ")] },
  { cat: "harassment", w: 0.45, why: "Insults you (Amharic).",
    any: [R("ደደብ|ዝም\\s*በይ|ቆሻሻ")] },
];

// Benign idioms that look violent but are not ("you killed it", "dying of laughter").
const BENIGN = [
  /\b(?:you|u)\s+(?:totally\s+|absolutely\s+|really\s+)?(?:killed|slayed|smashed|nailed|crushed)\s+(?:it|that|the\s+\w+)\b/i,
  /\bkill(?:ing)?\s+(?:time|it|the\s+game|me\s+with\s+(?:laughter|this))\b/i,
  /\b(?:dying|dead)\s+(?:of\s+laughter|laughing|lol|😂)\b/i,
  /\b(?:i'?m|im)\s+(?:dead|dying)\b\s*(?:lol|lmao|😂|🤣|💀)/i,
  /\bbreak\s+(?:a\s+)?leg\b/i,
];

// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

function ruleMatches(rule, texts) {
  const hit = (re) => texts.some((t) => re.test(t));
  if (rule.all) return rule.all.every(hit);
  return rule.any.some(hit);
}

/**
 * Analyse one message. `context` is optional earlier messages in the same
 * conversation (oldest first); they raise the score of repeated patterns
 * (e.g. escalating messages from the same sender).
 */
export function analyzeLocal(text, context = []) {
  const message = (text || "").trim();
  if (!message) return emptyResult();

  let texts = variants(message);
  // Strip benign idioms before matching so "you killed it" doesn't read as a threat.
  texts = texts.map((t) => BENIGN.reduce((acc, re) => acc.replace(new RegExp(re.source, "gi"), " "), t));

  const scores = {};
  const reasons = {};
  for (const rule of RULES) {
    if (!ruleMatches(rule, texts)) continue;
    // Noisy-OR: independent pieces of evidence add up but never exceed 1.
    scores[rule.cat] = 1 - (1 - (scores[rule.cat] ?? 0)) * (1 - rule.w);
    (reasons[rule.cat] ??= []).push(rule.why);
  }

  // Context: if earlier messages in the thread also raised concerns, this one
  // is part of a pattern, so nudge the categories they share upward.
  const ctx = (context || []).filter(Boolean).slice(-5);
  let contextNote = null;
  if (ctx.length && Object.keys(scores).length) {
    const prior = ctx.map((c) => analyzeLocal(c).categories.map((x) => x.id)).flat();
    let boosted = false;
    for (const cat of Object.keys(scores)) {
      if (prior.includes(cat)) { scores[cat] = Math.min(1, scores[cat] + 0.15); boosted = true; }
    }
    if (boosted) contextNote = "Earlier messages in this conversation showed a similar pattern, so this one was rated higher.";
  }

  const categories = Object.entries(scores)
    .filter(([, s]) => s >= 0.3)
    .sort((a, b) => b[1] - a[1])
    .map(([id, score]) => ({ id, label: CATEGORIES[id].label, score: round(score) }));

  const top = categories[0]?.score ?? 0;
  const level = top >= 0.75 ? "high" : top >= 0.4 ? "concerning" : "none";
  const ids = level === "none" ? [] : categories.map((c) => c.id);

  const explanation = level === "none"
    ? "SafeHer didn't find clear signs of abuse in this message. Trust your instincts: if something feels wrong, it's okay to step away or talk to someone."
    : [...new Set(ids.flatMap((id) => reasons[id]))].slice(0, 3).join(" ") + (contextNote ? " " + contextNote : "");

  return {
    level,
    confidence: round(level === "none" ? 1 - top : top),
    categories: level === "none" ? [] : categories,
    explanation,
    suggestions: suggestionsFor(ids, level),
    engine: "local",
  };
}

function emptyResult() {
  return { level: "none", confidence: 0, categories: [], explanation: "No text to analyse.", suggestions: [], engine: "local" };
}

const round = (n) => Math.round(n * 100) / 100;
