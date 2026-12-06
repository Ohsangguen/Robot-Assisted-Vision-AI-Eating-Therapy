import type { HowContent } from "@/components/mealo/sections/HowSection";
import type { BoxItem } from "@/components/mealo/sections/QuickViewModal";
import { APP_CTA_EN } from "@/content/site.en";
import { BOX_ITEMS as KO_ITEMS, how as ko } from "@/content/universal/how";

const SAMPLE_NOTE = "The people and records in the caregiver web you can open now are all sample data. The demo is in Korean.";
const HINT = "Tap for details";

type BoxCopy = Pick<BoxItem, "chips" | "name" | "sub" | "hint" | "detail">;

/** Same order as the Korean items (base, app, web, report): ids and art are shared. */
const COPY: BoxCopy[] = [
  {
    chips: [{ label: "Robot", accent: true }, { label: "1 phone + 1 base" }],
    name: "Mealo base",
    sub: "A wheeled stand that holds the phone",
    hint: HINT,
    detail: {
      text: "A small robot that sits on the dining table. Set a phone on it and it points the camera toward the person eating.",
      points: ["Only the camera angle moves; nothing touches the body", "One smartphone and one base are all you need"],
      cta: { label: "See product details", href: "/product" },
    },
  },
  {
    chips: [{ label: "Smartphone" }, { label: "Real time" }],
    name: "Measurement app",
    sub: "Reads every bite and guides with screen and sound",
    hint: HINT,
    detail: {
      text: "All the reading and guiding happens on the phone, in real time. The person eating only needs to watch the on-screen buddy.",
      points: ["Video is processed on the phone only and is never stored", "Only a summary of each bite leaves the phone"],
      cta: { label: "See data principles", href: "/data-principles" },
    },
  },
  {
    chips: [{ label: "Caregivers" }, { label: "Sample data" }],
    name: "Caregiver web",
    sub: "Everyone on one screen",
    hint: HINT,
    detail: {
      text: "Shows everyone who is eating on a single screen. A flag comes up only when someone needs a look.",
      points: ["One caregiver, several people, one screen", "After the meal it continues into bite-by-bite records"],
      note: SAMPLE_NOTE,
      cta: { label: APP_CTA_EN, href: "/app" },
    },
  },
  {
    chips: [{ label: "Records" }, { label: "Sample data" }],
    name: "Reports",
    sub: "A record of every bite",
    hint: HINT,
    detail: {
      text: "After the meal, the chew count and state of every bite stay on record. Conversations can start from records instead of guesses.",
      points: ["Amount eaten on five levels, from all to none", "Evidence for diet and guidance plans"],
      note: SAMPLE_NOTE,
      cta: { label: "View in the caregiver web (Korean demo)", href: "/app" },
    },
  },
];

export const BOX_ITEMS: BoxItem[] = KO_ITEMS.map((item, i) => ({ id: item.id, art: item.art, detailArt: item.detailArt, ...COPY[i] }));

export const HOW_LEGAL = [
  "Mealo guides and records; it is not a tool for diagnosis or treatment.",
  "Video is processed on the phone only and is never stored.",
  "All people and records in the caregiver web are sample data.",
];

export const how: HowContent = {
  titleLead: "Getting started takes",
  titleAccent: "three steps",
  pills: [
    { label: "Contact us", href: "/contact" },
    { label: "See product details", href: "/product" },
  ],
  heroLook: ko.heroLook,
  subheadLead: "Inside Mealo:",
  subheadAccent: "four parts",
  openLabel: "details",
  items: BOX_ITEMS,
  cardsNote: "People and records shown in the caregiver web and reports are all sample data.",
  steps: [
    { label: "Set it down", body: "Put Mealo on the dining table and dock a smartphone.", icon: "robot" },
    { label: "Eat as usual", body: "The person eats independently, as always. The on-screen buddy guides each bite.", icon: "spoon" },
    { label: "Check the record", body: "After the meal, review the bite-by-bite record in the caregiver web.", icon: "chart" },
  ],
  billboard: {
    look: ko.billboard.look,
    title: "Set it down, eat as usual, check the record.",
    text: "One smartphone and one base. That's the whole setup.",
    cta: { label: "Contact us", href: "/contact" },
  },
  legal: HOW_LEGAL,
};
