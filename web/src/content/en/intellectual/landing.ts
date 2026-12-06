import type { PromoContent } from "@/components/mealo/PromoBanner";
import type { CharacterContent } from "@/components/mealo/sections/CharacterSection";
import type { HeroContent } from "@/components/mealo/sections/HeroSection";
import type { HowContent } from "@/components/mealo/sections/HowSection";
import type { InquiryContent } from "@/components/mealo/sections/InquirySection";
import type { ReadContent } from "@/components/mealo/sections/ReadSection";
import type { ResearchContent } from "@/components/mealo/sections/ResearchSection";
import { character as characterKo } from "@/content/intellectual/character";
import { inquiry as inquiryKo } from "@/content/intellectual/inquiry";
import { read as readKo } from "@/content/intellectual/read";
import { APP_CTA_EN } from "@/content/site.en";
import { CATEGORY_TONES } from "@/content/universal/hero";
import { FACTS_FOOTNOTE, FIELD_FACTS as F, GUIDE_CARDS as G, GUIDE_NOTE, QUIZ_OPTIONS as Q } from "../universal/character";
import { MEET_TILE, WEB_TILE } from "../universal/hero";
import { how as howBase, HOW_LEGAL } from "../universal/how";
import { INQUIRY_FORM } from "../universal";
import { read as readBase, READ_CARDS as R } from "../universal/read";
import { READ_FILM } from "../universal/read-film";
import { TRUST_CARDS as T } from "../universal/research";

const CONTACT = { label: "Contact us", href: "/contact?type=disability-facility" };

export const promo: PromoContent = {
  text: "Now rolling out at Pyeonggang House, a residential facility",
  chip: "How it runs",
  href: "#how",
};

const CATEGORIES = [
  { href: "#read", lead: "Eating too fast?", word: "Slow down" },
  { href: "#character", lead: "Not chewed enough?", word: "Chew well" },
  { href: "#how", lead: "Getting started in", word: "three steps" },
  { href: CONTACT.href, lead: "For your organization:", word: "contact us" },
];

export const hero: HeroContent = {
  titleLead: "Eating independently,",
  titleAccent: "with Mealo alongside",
  featured: [
    { ...MEET_TILE, lead: "Beside your support staff" },
    { ...WEB_TILE, lead: "All on one screen", accent: "Caregiver web" },
  ],
  categories: CATEGORIES.map((item, i) => ({ ...item, ...CATEGORY_TONES[i] })),
};

export const read: ReadContent = {
  ...readBase,
  titleAccent: "It follows each person.",
  sceneAccent: "Even with many people to watch,",
  sceneText: "Mealo stays close, reading each bite and guiding.",
  sceneLook: readKo.sceneLook,
  film: {
    ...READ_FILM,
    first: "care",
    chapters: {
      ...READ_FILM.chapters,
      scan: { ...READ_FILM.chapters.scan, detail: "It recognizes the food on the tray and sets a chew target for this bite that fits the food and the person: more chews for tougher foods." },
      intake: { ...READ_FILM.chapters.intake, detail: "It catches the moment each bite goes in, even while staff are helping someone else." },
      guide: { ...READ_FILM.chapters.guide, text: "Expression and sound when rushed.", detail: "No reading needed: when eating gets rushed, the on-screen buddy eases the pace with expression and sound." },
      alert: {
        ...READ_FILM.chapters.alert,
        title: "It tells support staff when a look is needed",
        detail: "If a bite goes down under-chewed, or another goes in mid-chew, it guides on screen first and, when needed, notifies the staff screen so the moment to check in is not missed.",
      },
    },
  },
  sceneBubbles: ["Slow down", "Well chewed"],
  rowTitle: "What Mealo does beside direct support staff",
  cards: [
    { ...R.slow, title: "Slow down when rushed", note: "When bites come too close together", sub: "The on-screen buddy eases the pace" },
    { ...R.chew, sub: "Follow the sound, no reading needed" },
    { ...R.praise, sub: "Praise through expression and sound" },
    { ...R.record, note: "Sent to the staff screen", sub: "Under-chewed bites stay on record" },
    { ...R.wear, sub: "As usual, with no unfamiliar devices" },
    { ...R.food, sub: "More chews for tougher foods" },
    R.force,
  ],
  app: {
    ...readBase.app,
    title: "Everyone on one screen",
    text: "Bite records for everyone who is eating gather in the caregiver web. Step in only when someone needs a look.",
  },
  stat: {
    ...readBase.stat,
    title: "We count for you",
    text: "Chew counts aren't missed while you support several people. Accuracy confirmed in KAIST research.",
    cta: CONTACT,
  },
};

export const character: CharacterContent = {
  titleLines: ["Faces and sounds,", "not long words"],
  pills: [CONTACT, { label: APP_CTA_EN, href: "/app" }],
  screen: characterKo.screen,
  subhead: "For direct support staff, one line per state",
  cards: [G.early, G.chewing, G.done, G.empty, G.drink],
  cardsNote: GUIDE_NOTE,
  quiz: { title: "Is it right for us?", options: [Q.facility, Q.school, Q.careHome, Q.rehab] },
  facts: { label: "Mealtimes for people with intellectual disabilities", slides: [F.watch, F.risk, F.record] },
  footnote: FACTS_FOOTNOTE,
};

export const how: HowContent = {
  ...howBase,
  pills: [CONTACT, { label: "See product details", href: "/product" }],
  steps: [
    { label: "Choose ahead", body: "Before the meal, direct support staff choose who Mealo will sit with today and how it guides.", icon: "robot" },
    { label: "Eat as usual", body: "During the meal, Mealo reads and guides each bite. Staff see several people together on screen.", icon: "spoon" },
    { label: "Check the record", body: "After the meal, review the bite-by-bite record and use it in diet and guidance plans.", icon: "chart" },
  ],
  billboard: {
    ...howBase.billboard,
    title: "Choose first, eat as usual, check the record.",
    text: "Rolling out now with Pyeonggang House, a residential facility for people with severe disabilities.",
    cta: { label: "Contact us", href: "/contact?type=disability-facility" },
  },
  legal: [...HOW_LEGAL, "The rollout at Pyeonggang House is currently in progress."],
};

export const research: ResearchContent = {
  title: ["Refined in the field", "with a residential facility"],
  lede: "It began in KAIST research and is now being introduced at mealtimes at Pyeonggang House, a residential facility for people with severe disabilities.",
  ariaLabel: "Mealo's path so far",
  cards: [T.facility, T.lab, T.award],
};

export const inquiry: InquiryContent = {
  ...INQUIRY_FORM,
  title: "Mealo for mealtimes at your facility or school",
  lede: "We first listen to your food textures and guidance approach, then find the right fit together.",
  contactType: inquiryKo.contactType,
  robot: inquiryKo.robot,
};
