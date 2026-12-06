import type { LandingContent } from "@/components/mealo/LandingPage";
import type { CaregiverWebContent } from "@/components/mealo/sections/CaregiverWebSection";
import { localizeLinks } from "@/content/locale";
import type { PageMeta } from "@/content/pages/types";
import { APP_DEMO_CTA, DEMO_NOTE, ONE_LINE_SENTENCES, PREVIEW_NOTE } from "../universal/caregiver";
import { audience } from "./audience";
import { character, hero, how, inquiry, promo, read, research } from "./landing";

export const intellectualMetaEn: PageMeta = {
  title: "Mealo for people with intellectual disabilities",
  description:
    "Mealo flags under-chewed and rushed bites as they happen and keeps a record of each one. For direct support staff, special education teachers and families.",
};

const caregiver: CaregiverWebContent = {
  eyebrow: "Caregiver web",
  title: ["Who needs a look, first.", "One record for everyone."],
  primary: APP_DEMO_CTA,
  secondary: { label: "Data principles", href: "/data-principles" },
  tabs: [
    { view: "today", label: "Needs a look", caption: "Gathers the people who under-chewed, ate fast or left a lot over their last five meals." },
    { view: "report", label: "Report", caption: "Sums up how a person chews over a period, in sentences and charts." },
    { view: "meal", label: "Bite by bite", caption: "Opens one meal bite by bite to show which bites were under-chewed." },
  ],
  left: {
    title: ["Who needs", "a look first"],
    copy: "People who under-chew or eat fast are shown first.",
  },
  right: {
    title: ["Meetings,", "one report"],
    copy: "Direct support staff, special education teachers and families talk from the same record.",
    cta: { label: "Open a report (Korean demo)", href: "/app/report" },
  },
  marquee: {
    title: ["Person by person,", "one line each"],
    sentences: ONE_LINE_SENTENCES,
    cta: { label: "View in the Korean demo", href: "/app" },
  },
  privacy: {
    title: ["No face video", "is kept"],
    badge: "Only bite summaries are kept",
    cta: { label: "Data principles", href: "/data-principles" },
  },
  demoNote: DEMO_NOTE,
  previewNote: PREVIEW_NOTE,
};

/** Written with Korean-site paths; `localizeLinks` moves every internal link under /en. */
export const intellectualEn: LandingContent = localizeLinks<LandingContent>(
  { promo, hero, read, character, how, audience, caregiver, research, inquiry },
  "en",
);
