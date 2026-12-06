import type { AudienceContent } from "@/components/mealo/sections/AudienceSection";
import { audience as ko } from "@/content/universal/audience";

type CardCopy = { name: string; line: string; tag: string; alt?: string };
type FocusCopy = { title: [string, string]; items: { name: string; type: string }[] };

/** Same order as the Korean cards: ids, links and robot looks are shared. */
const CARDS: CardCopy[] = [
  { name: "Aged care", line: "Several mealtimes on one screen", tag: "Care homes · Day care", alt: "A care worker helping a resident at a care-home table, with Mealo on the table" },
  { name: "Rehabilitation", line: "Practice eating independently again", tag: "Rehab hospitals · Centers", alt: "A man eating soup, with Mealo beside the bowl showing his chew count" },
  { name: "Children", line: "Chewing well with the on-screen buddy", tag: "Building chewing habits", alt: "Children eating lunch, with Mealo at the front of the table" },
  { name: "Intellectual disabilities", line: "Guidance fitted to each person", tag: "Residential · Day facilities", alt: "An adult helping a child with a meal, with Mealo on the table" },
  { name: "Special schools", line: "At school lunch, beside the teacher", tag: "Developmental disabilities", alt: "Students’ hands and lunch boxes, with Mealo on the table showing a praise face" },
];

const GUIDE = "Guidance";
const RECORD = "Record";
const WEB = "Caregiver web";

const FOCUS: FocusCopy[] = [
  { title: ["Older adults", "& care workers"], items: [{ name: "Chew reminders", type: GUIDE }, { name: "Bite records", type: RECORD }] },
  { title: ["Rehab patients", "& therapists"], items: [{ name: "Slow-down cues", type: GUIDE }, { name: "Bite force", type: RECORD }] },
  { title: ["Children", "& teachers"], items: [{ name: "Praise", type: GUIDE }, { name: "Chew sounds", type: GUIDE }] },
  { title: ["Students & special", "education teachers"], items: [{ name: "Bite records", type: RECORD }, { name: "Food type", type: "Recognition" }] },
  { title: ["Residents & direct", "support staff"], items: [{ name: "People to check", type: WEB }, { name: "Period reports", type: WEB }] },
];

export const audience: AudienceContent = {
  chips: ["Who it's for", "Four kinds of mealtimes"],
  title: ["Any table,", "one Mealo"],
  primary: { label: "Contact us", href: "/contact" },
  secondary: { label: "See the product", href: "/product" },
  heroShots: ko.heroShots,
  cardsTitle: "Where Mealo is used",
  cards: ko.cards.map((card, i) => {
    const { alt, ...copy } = CARDS[i];
    return { ...card, ...copy, photo: card.photo && alt ? { ...card.photo, alt } : card.photo };
  }),
  note: "Mealo guides and records mealtimes. It is not a tool for diagnosis or treatment.",
  imageNote: "Images are illustrative composites, not photographs of a real deployment.",
  focus: {
    title: ["For every pair", "at the table"],
    cta: { label: "Contact us", href: "/contact" },
    cards: ko.focus.cards.map((card, i) => ({ ...card, ...FOCUS[i] })),
    caption: "Pairings are examples to help explain. The same features work in every setting.",
  },
  quality: {
    ...ko.quality,
    title: "Nothing to wear or attach",
    cta: { label: "See the product", href: "/product" },
    stamp: ["Camera only", "No video stored"],
    photo: { src: ko.quality.photo.src, alt: "The two eyes on Mealo's phone screen" },
  },
};
