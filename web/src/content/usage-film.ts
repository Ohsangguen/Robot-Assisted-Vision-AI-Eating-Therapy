/**
 * The produced usage films at the top of the read section, and where each chapter sits in each film (seconds).
 * Times come from the film's edit list (`scripts/film/timeline.py`, CHAPTERS); rebuild the film and copy them here if the cut changes.
 * Chapter ids are fixed: the copy for each one lives in the landing content (`read.film.chapters[id]`).
 * Chapters must be in order and must not overlap.
 */
export type UsageFilmChapterId = "scan" | "intake" | "chew" | "guide" | "alert" | "stats";
export type UsageFilmId = "child" | "care";

export type UsageFilmChapter = { id: UsageFilmChapterId; start: number; end: number };
export type UsageFilm = { id: UsageFilmId; src: string; poster: string; chapters: UsageFilmChapter[] };

export const USAGE_FILMS: UsageFilm[] = [
  {
    id: "child",
    src: "/media/video/usage-film.mp4",
    poster: "/media/video/usage-film.jpg",
    chapters: [
      { id: "scan", start: 0, end: 2.5 },
      { id: "intake", start: 2.5, end: 9.5 },
      { id: "chew", start: 9.5, end: 21.5 },
      { id: "guide", start: 21.5, end: 27 },
      { id: "alert", start: 27, end: 33 },
      { id: "stats", start: 33, end: 40 },
    ],
  },
  {
    id: "care",
    src: "/media/video/usage-film-care.mp4",
    poster: "/media/video/usage-film-care.jpg",
    chapters: [
      { id: "scan", start: 0, end: 4 },
      { id: "intake", start: 4, end: 9.5 },
      { id: "chew", start: 9.5, end: 22.5 },
      { id: "guide", start: 22.5, end: 27 },
      { id: "alert", start: 27, end: 33 },
      { id: "stats", start: 33, end: 40 },
    ],
  },
];
