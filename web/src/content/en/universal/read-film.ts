import type { ReadFilmContent } from "@/components/mealo/sections/film/types";

/** English words of the usage film. Chapter times live in `@/content/usage-film`. */
export const READ_FILM: ReadFilmContent = {
  label: "Mealo usage film",
  videoLabel: "A film in six scenes of Mealo on the table, keeping company through a meal",
  chaptersLabel: "Film scenes",
  play: "Play film",
  pause: "Pause film",
  pending: "Usage film coming soon",
  films: { child: "Child", care: "Care facility resident" },
  next: "Next film",
  note: "Demonstration film · figures and caregiver web screens are samples",
  chapters: {
    scan: {
      title: "It scans the tray",
      text: "Recognizes the food on the tray.",
      detail: "It tilts down to recognize the food, then sets a chew target for this bite that fits the food and the person.",
    },
    intake: {
      title: "It spots each bite",
      text: "Notices the moment the spoon goes in.",
      detail: "It notices the moment the spoon goes in and starts counting that bite on its own.",
    },
    chew: {
      title: "It reads how you chew, not just that you chew",
      text: "Count · pace · bite force · time between bites.",
      detail:
        "Bite force is estimated from jaw movement in the video, with no sensor on the body. With the same number of chews, weak force means food tends to go down in lumps, so Mealo looks at count and force together.",
      source: "Chew count accuracy 98~99% · agreement with measured bite force 0.79~0.85 (S. Oh and H. W. Ka, KAIST, 2026)",
    },
    guide: {
      title: "It guides: slow down, chew well",
      text: "Eases the pace when it gets too fast.",
      detail: "When chewing is too fast or not enough, the on-screen buddy guides with expression and sound to slow down and chew well.",
    },
    alert: {
      title: "It tells the caregiver when a look is needed",
      text: "Under-chewed, or going too fast.",
      detail: "If a bite goes down under-chewed, or another goes in mid-chew, it guides on screen first and, when needed, notifies the caregiver screen so the moment to check in is not missed.",
    },
    stats: {
      title: "Records become statistics",
      text: "Amount eaten, chewing, estimated nutrition.",
      detail: "Bite records add up to amount eaten, how well each bite was chewed, under-chewed and rushed bites, and estimated calories and protein, so caregivers and family can follow the change day by day.",
    },
  },
};
