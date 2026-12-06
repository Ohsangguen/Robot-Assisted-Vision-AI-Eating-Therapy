import { existsSync } from "node:fs";
import { join } from "node:path";
import { USAGE_FILMS, type UsageFilmId } from "@/content/usage-film";

const inPublic = (url: string) => existsSync(join(process.cwd(), "public", url));

export type UsageFilmFiles = Record<UsageFilmId, { video: boolean; poster: boolean }>;

/** Server only. Which of the films' files are actually in /public, so the player never requests a missing one. */
export function usageFilmFiles() {
  return Object.fromEntries(USAGE_FILMS.map((f) => [f.id, { video: inPublic(f.src), poster: inPublic(f.poster) }])) as UsageFilmFiles;
}
