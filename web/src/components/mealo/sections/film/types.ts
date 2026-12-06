import type { UsageFilmChapterId, UsageFilmId } from "@/content/usage-film";

/** Words of the usage film player. Plain strings only: the object crosses the server/client boundary. */
export type ReadFilmContent = {
  /** name of the whole block for assistive tech */
  label: string;
  /** what the film shows, for screen readers */
  videoLabel: string;
  chaptersLabel: string;
  play: string;
  pause: string;
  /** shown in the frame while the film file is not there yet */
  pending: string;
  /** who eats in each film, shown on the frame and in the "next film" button */
  films: Record<UsageFilmId, string>;
  /** lead of the next button's name, e.g. "다음 영상" */
  next: string;
  /** the film shown first (default: the first of USAGE_FILMS) */
  first?: UsageFilmId;
  /** honesty note under the frame */
  note: string;
  /** `detail` is the longer line under the frame while the chapter plays; `source` a small citation line */
  chapters: Record<UsageFilmChapterId, { title: string; text: string; detail: string; source?: string }>;
};
