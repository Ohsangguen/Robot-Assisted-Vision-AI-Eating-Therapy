import type { AudienceContent } from "@/components/mealo/sections/AudienceSection";
import { audience as ko } from "@/content/intellectual/audience";
import { APP_CTA_EN } from "@/content/site.en";

type CardCopy = { name: string; line: string; tag: string; alt?: string };
type FocusCopy = { title: [string, string]; items: { name: string; type: string }[] };

/** Same order as the Korean cards: links and robot looks are shared. */
const CARDS: CardCopy[] = [
  { name: "Residential facilities", line: "Every meal, everyone on one screen", tag: "In progress at Pyeonggang House", alt: "A table with a bowl and a glass, and Mealo seen from behind, facing the person eating" },
  { name: "Day programs", line: "For daytime mealtimes", tag: "Day activity centers" },
  { name: "Special schools", line: "At school lunch, beside the teacher", tag: "Developmental disabilities", alt: "Students’ hands and lunch boxes, with Mealo on the table showing a praise face" },
  { name: "Staff & teachers", line: "Flags only the moments that need a look", tag: "Direct support · Special education", alt: "An adult helping a child with a meal, with Mealo on the table" },
  { name: "Families", line: "Talk it over with the same record", tag: "Consultations · Meetings" },
];

const GUIDE = "Guidance";
const RECORD = "Record";
const WEB = "Caregiver web";

const FOCUS: FocusCopy[] = [
  { title: ["Under-chewed", "bites"], items: [{ name: "Chew count", type: RECORD }, { name: "Bite target", type: "Standard" }] },
  { title: ["Well-chewed", "bites"], items: [{ name: "Praise", type: GUIDE }, { name: "Chew sounds", type: GUIDE }] },
  { title: ["Another spoonful", "mid-chew"], items: [{ name: "Spoon timing", type: RECORD }, { name: "People to check", type: WEB }] },
  { title: ["Bites eaten", "too fast"], items: [{ name: "Slow-down cues", type: GUIDE }, { name: "Bite spacing", type: RECORD }] },
  { title: ["School lunch,", "bite by bite"], items: [{ name: "Bite records", type: RECORD }, { name: "Period reports", type: WEB }] },
];

export const audience: AudienceContent = {
  chips: ["Who it's for", "People with intellectual disabilities and their supporters"],
  title: ["Each person,", "each bite"],
  primary: { label: "Contact us", href: "/contact?type=disability-facility" },
  secondary: { label: "See the product", href: "/product" },
  heroShots: ko.heroShots,
  cardsTitle: "Where, and with whom",
  cards: ko.cards.map((card, i) => {
    const { alt, ...copy } = CARDS[i];
    return { ...card, ...copy, photo: card.photo && alt ? { ...card.photo, alt } : card.photo };
  }),
  note: "Mealo guides and records mealtimes. It is not a tool for diagnosis or treatment.",
  imageNote: "Images are illustrative composites, not photographs of a real deployment.",
  focus: {
    title: ["What you watched for", "becomes a record"],
    cta: { label: APP_CTA_EN, href: "/app" },
    cards: ko.focus.cards.map((card, i) => ({ ...card, ...FOCUS[i] })),
    caption: "These are the kinds of records you can see in the caregiver web. All people and records there are sample data.",
  },
  quality: {
    ...ko.quality,
    title: "As usual, on their own",
    cta: { label: "See the product", href: "/product" },
    stamp: ["Camera only", "No body contact"],
    photo: { src: ko.quality.photo.src, alt: "The two eyes on Mealo's phone screen" },
  },
};
