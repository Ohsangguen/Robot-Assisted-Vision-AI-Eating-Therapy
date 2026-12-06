import type { CharacterContent, GuideCard } from "@/components/mealo/sections/CharacterSection";
import type { FactSlide } from "@/components/mealo/sections/FactCarousel";
import type { LinkRef } from "@/components/mealo/sections/kit";
import { character as ko, GUIDE_CARDS as KO_GUIDE } from "@/content/universal/character";

const FIELD_SOURCE = "Figure cited in Mealo's introduction materials";

export const FIELD_FACTS: Record<"watch" | "record" | "risk" | "aged" | "workforce", FactSlide> = {
  watch: { text: "One caregiver watches 5 to 6 people at once during a meal.", source: FIELD_SOURCE },
  record: {
    text: "Chewing records kept during meals today: 0.",
    source: FIELD_SOURCE,
    note: "Today's tools measure once, in an exam room",
  },
  risk: {
    text: "People with intellectual disabilities in facilities face 5.3 times the risk of death from choking.",
    source: FIELD_SOURCE,
    note: "Compared with the general population",
  },
  aged: { text: "In the U.S., more than 4,100 people aged 65 and over die from choking each year.", source: FIELD_SOURCE },
  workforce: { text: "By 2030, the world will be short 11 million health workers.", source: "World Health Organization (WHO)" },
};

type GuideKey = keyof typeof KO_GUIDE;
type GuideCopy = Pick<GuideCard, "state" | "tag" | "title" | "sub">;

/** English renderings of the product's on-screen lines (the product UI is Korean); food and counts are made up. */
const GUIDE_COPY: Record<GuideKey, GuideCopy> = {
  chewing: { state: "Chewing", tag: "Guidance", title: "Chewing now", sub: "Multigrain rice · 8 more chews would be good" },
  done: { state: "Target reached", tag: "Praise", title: "Well chewed", sub: "Multigrain rice · reached the target of 20 chews" },
  early: { state: "Under-chewed", tag: "Check", title: "Not chewed enough", sub: "Help them chew the next bite a little more slowly" },
  empty: { state: "Mouth empty", tag: "Waiting", title: "Waiting for the next bite", sub: "Please check that the mouth is empty" },
  drink: { state: "Drinking", tag: "Record", title: "Drinking now", sub: "Seaweed soup" },
  start: { state: "Before the meal", tag: "Ready", title: "Please start the meal", sub: "Press start to begin recording" },
};

const guide = (key: GuideKey): GuideCard => ({ ...KO_GUIDE[key], ...GUIDE_COPY[key] });

export const GUIDE_CARDS: Record<GuideKey, GuideCard> = {
  chewing: guide("chewing"),
  done: guide("done"),
  early: guide("early"),
  empty: guide("empty"),
  drink: guide("drink"),
  start: guide("start"),
};

export const GUIDE_NOTE =
  "Lines are English renderings of the caregiver web's mealtime screen, which is in Korean. Foods and counts are made-up examples.";

export const QUIZ_OPTIONS: Record<"careHome" | "rehab" | "school" | "facility", LinkRef> = {
  careHome: { label: "Care home or day care", href: "/contact?type=care-home" },
  rehab: { label: "Rehabilitation hospital or center", href: "/contact?type=rehab" },
  school: { label: "Special school", href: "/contact?type=special-school" },
  facility: { label: "Disability residential or day facility", href: "/contact?type=disability-facility" },
};

export const FACTS_FOOTNOTE =
  "Figures are those cited in Mealo's introduction materials. Mealo guides and records; it is not a tool for diagnosis or treatment.";

const G = GUIDE_CARDS;
const F = FIELD_FACTS;
const Q = QUIZ_OPTIONS;

export const character: CharacterContent = {
  titleLines: ["A buddy on screen", "chews along"],
  pills: [
    { label: "Contact us", href: "/contact" },
    { label: "See more screens", href: "/product" },
  ],
  screen: ko.screen,
  subhead: "One short line for every state",
  cards: [G.chewing, G.done, G.early, G.empty, G.drink, G.start],
  cardsNote: GUIDE_NOTE,
  quiz: { title: "Is it right for us?", options: [Q.careHome, Q.rehab, Q.school, Q.facility] },
  facts: { label: "Mealtimes today", slides: [F.watch, F.record, F.risk, F.aged, F.workforce] },
  footnote: FACTS_FOOTNOTE,
};
