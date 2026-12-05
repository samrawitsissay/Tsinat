// Help for women in Ethiopia: organisations, services that remove intimate
// images, and plain-language notes on the laws that apply.
//
// IMPORTANT: every contact here was checked against public sources on
// 2026-12-05 (see `source`). Contacts change. Tsinat should confirm each entry
// with the organisation itself before launch and re-check them regularly.
// Never add a phone number that hasn't been confirmed: a wrong number can put
// someone in danger.

export const LAST_CHECKED = "December 2026";

export const ORGANISATIONS = [
  {
    id: "ewla",
    name: "Ethiopian Women Lawyers Association (EWLA)",
    am: "የኢትዮጵያ ሴት የሕግ ባለሙያዎች ማኅበር",
    what: "Free legal advice and representation for women and girls, including survivors of gender-based violence.",
    contacts: [
      { type: "phone", label: "Free hotline", value: "7711", note: "Toll-free. Amharic, Afaan Oromo and Tigrinya." },
      { type: "phone", label: "Office", value: "+251 11 550 8783" },
      { type: "web", label: "Website", value: "https://ewla-et.org" },
    ],
    tags: ["legal", "hotline"],
    source: "ewla-et.org; UNFPA Ethiopia",
  },
  {
    id: "setaweet",
    name: "Setaweet",
    am: "ሴታዊት",
    what: "Ethiopian feminist organisation. Psychosocial support and referrals for women facing violence.",
    contacts: [
      { type: "web", label: "Website", value: "https://setaweet.com" },
      { type: "web", label: "Telegram channel", value: "https://t.me/setaweet" },
    ],
    tags: ["support"],
    source: "setaweet.com; Womankind Worldwide",
  },
  {
    id: "newa",
    name: "Network of Ethiopian Women's Associations (NEWA)",
    am: "የኢትዮጵያ ሴቶች ማኅበራት ኅብረት",
    what: "National network of women's rights organisations. Can refer you to a member organisation near you.",
    contacts: [
      { type: "phone", label: "Office", value: "+251 11 821 7758" },
      { type: "web", label: "Website", value: "https://newaethiopia.org" },
    ],
    tags: ["referral"],
    source: "newaethiopia.org",
  },
];

export const ONE_STOP_CENTRES = {
  title: "GBV one-stop centres (Addis Ababa)",
  what: "Free medical care, counselling, police and legal support in one place for survivors of sexual violence.",
  places: [
    "Gandhi Memorial Hospital",
    "St. Paul's Hospital Millennium Medical College",
    "Menelik II Comprehensive Specialized Hospital",
    "Tirunesh Beijing General Hospital",
    "Abebech Gobena Maternal and Child Health Hospital",
  ],
  note: "Other regions have one-stop centres at major hospitals too. Ask EWLA (7711) for the nearest one.",
  source: "UK Government survivor guidance for Ethiopia; UNFPA; UNHCR Ethiopia",
};

export const POLICE = {
  title: "Reporting to the police",
  emergency: { label: "Police emergency", value: "991" },
  steps: [
    "If you are in immediate danger, call 991 or go to the nearest police station.",
    "To report online abuse, go to your local police station (or a one-stop centre) and ask to file a complaint.",
    "Bring your evidence: the SafeHer evidence PDF, screenshots showing the date and username, and links to the account or messages.",
    "Write down the name of the officer and the case number you are given.",
    "You can bring someone you trust, or ask EWLA (7711) for free legal help before or after you go.",
  ],
};

export const LAWS = [
  {
    id: "computer-crime",
    name: "Computer Crime Proclamation No. 958/2016",
    plain: [
      "Makes it a crime to use computers, phones or the internet to intimidate or threaten someone, or to attack their liberty and reputation (Article 13).",
      "Covers getting into someone's account or device without permission, and pretending to be someone else online.",
      "Covers spreading obscene or indecent content involving minors.",
    ],
  },
  {
    id: "hate-speech",
    name: "Hate Speech and Disinformation Prevention and Suppression Proclamation No. 1185/2020",
    plain: [
      "Prohibits speech, including on social media, that deliberately promotes hatred, discrimination or attacks against a person or group because of their gender, ethnicity, religion, race or disability.",
      "Social media companies are expected to act on reports of hate speech on their platforms.",
    ],
  },
];

export const LEGAL_NOTE =
  "This is general information, not legal advice. Laws are amended, and how they apply depends on your situation. EWLA (7711) gives free legal advice to women.";

/** Services that remove intimate images across many platforms at once. */
export const IMAGE_REMOVAL = [
  {
    id: "stopncii",
    name: "StopNCII.org",
    who: "For anyone 18 or older",
    url: "https://stopncii.org/",
    what: "Creates a digital fingerprint (hash) of your intimate images on your own device, so Facebook, Instagram, TikTok, Reddit and other partner platforms can block them. The images themselves are never uploaded.",
  },
  {
    id: "takeitdown",
    name: "Take It Down",
    who: "If the image was taken when you were under 18",
    url: "https://takeitdown.ncmec.org/",
    what: "Run by NCMEC. Helps remove or stop the sharing of nude or sexual images taken before you turned 18. The images stay on your device.",
  },
];
