import type { ReadCard, ReadContent } from "@/components/mealo/sections/ReadSection";
import { APP_CTA_EN } from "@/content/site.en";
import { read as ko, READ_CARDS as KO_CARDS } from "@/content/universal/read";
import { READ_FILM } from "./read-film";

type CardKey = "chew" | "slow" | "praise" | "record" | "food" | "force" | "wear";
type CardCopy = Pick<ReadCard, "title" | "note" | "sub" | "chip" | "bubble">;

/** Same order as the Korean cards: looks and links are shared, only the words differ. */
const KEYS: CardKey[] = ["chew", "slow", "praise", "record", "food", "force", "wear"];

const COPY: Record<CardKey, CardCopy> = {
  chew: { title: "Chew reminders", note: "A sound with every chew", sub: "Counts along, chew by chew", bubble: "Nom nom" },
  slow: { title: "Slow-down cues", note: "Between one bite and the next", sub: "Eases the pace when it gets too fast", bubble: "Slow down" },
  praise: { title: "Praise when done", note: "When the bite hits its target", sub: "On to the next bite, feeling good", bubble: "Well chewed" },
  record: { title: "Bite records", note: "Sent to the caregiver screen", sub: "Talk from records, not guesses" },
  food: { title: "Food recognition", note: "Looks at the food on the spoon", sub: "A different chew target for each food" },
  force: { title: "Bite force reading", note: "Count and force together", sub: "Notices weakly chewed bites too" },
  wear: { title: "Nothing to wear", note: "Camera only", sub: "Eat independently, as usual", chip: "No video stored" },
};

export const READ_CARDS = Object.fromEntries(
  KEYS.map((key, i) => {
    const { href, look } = KO_CARDS[i];
    return [key, { href, look, ...COPY[key] }];
  }),
) as Record<CardKey, ReadCard>;

export const READ_SOURCE =
  "Source: S. Oh and H. W. Ka, “A Robot-Assisted Vision AI System for Personalized Eating Behavior Therapy” (title translated from Korean), KAIST, 2026. Mealo is not a tool for diagnosis or treatment.";

export const read: ReadContent = {
  titleLead: "Set it on the table.",
  titleAccent: "It follows every bite.",
  sceneAccent: "With just a camera,",
  sceneText: "Mealo reads chew count and bite force, and the on-screen buddy gently guides.",
  cta: { label: "Meet Mealo", href: "/product" },
  sceneLook: ko.sceneLook,
  film: READ_FILM,
  sceneBubbles: ["Nom nom", "Well chewed"],
  rowTitle: "What Mealo does at mealtime",
  cards: KEYS.map((key) => READ_CARDS[key]),
  cardsNote: "Guidance phrases are examples. Video is processed on the phone only and is never stored.",
  app: {
    title: "One screen for caregivers",
    text: "Every bite Mealo reads lands in the caregiver web. Step in only when someone needs a look.",
    cta: { label: APP_CTA_EN, href: "/app" },
    video: ko.app.video,
    caption: "Analysis screen demo recording · sample data",
  },
  stat: {
    ...ko.stat,
    title: "Accurate, chew by chew",
    text: "How accurately Mealo counts chews, confirmed in KAIST research.",
    cta: { label: "See the product", href: "/product" },
    label: "Chew count accuracy",
    award: { kicker: "RESKO 2026 paper competition", title: "Grand Prize" },
  },
  footnote: READ_SOURCE,
};
