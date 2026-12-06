import type { CaregiverWebContent } from "@/components/mealo/sections/CaregiverWebSection";
/** English renderings of the one-line summaries the caregiver web writes (the app itself is Korean). */
export const ONE_LINE_SENTENCES: string[] = [
  "Chews thoroughly",
  "Tends to under-chew",
  "Tends to eat fast",
  "Leaves a lot uneaten",
  "Eating steadily",
];

export const DEMO_NOTE =
  "The preview above is the Korean demo of the caregiver web. Every person, menu and record on screen is made-up sample data. It is not a tool for diagnosis or treatment.";

export const PREVIEW_NOTE = "Live preview of the Korean demo · sample data";

export const APP_DEMO_CTA = { label: "Open the Korean demo", href: "/app" };

export const caregiver: CaregiverWebContent = {
  eyebrow: "Caregiver web",
  title: ["Every bite, on record.", "Who needs a look, first."],
  primary: APP_DEMO_CTA,
  secondary: { label: "Data principles", href: "/data-principles" },
  tabs: [
    { view: "today", label: "Today", caption: "Shows the people who need a look first, with this week's amount eaten and chewing level." },
    { view: "meal", label: "Bite by bite", caption: "Opens one meal bite by bite." },
    { view: "report", label: "Report", caption: "Sums up what stands out in the records for a period, in sentences." },
  ],
  left: {
    title: ["One screen", "at mealtime"],
    copy: "See several mealtimes on one screen and step in only when someone needs a look.",
  },
  right: {
    title: ["After meals,", "bite records"],
    copy: "Chew count and the moment each spoonful went in are kept for every bite.",
    cta: APP_DEMO_CTA,
  },
  marquee: {
    title: ["As records build up,", "one line sums it up"],
    sentences: ONE_LINE_SENTENCES,
    cta: { label: "View in the Korean demo", href: "/app" },
  },
  privacy: {
    title: ["No video", "is stored"],
    badge: "Only bite summaries are kept",
    cta: { label: "Data principles", href: "/data-principles" },
  },
  demoNote: DEMO_NOTE,
  previewNote: PREVIEW_NOTE,
};
