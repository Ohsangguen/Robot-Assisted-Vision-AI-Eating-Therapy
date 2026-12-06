export type Locale = "ko" | "en";

export const LOCALES: Locale[] = ["ko", "en"];

const EN_PREFIX = "/en";

/** Paths that exist in Korean only and are never prefixed. */
const isShared = (path: string) => path === "/app" || path.startsWith("/app/") || path.startsWith("/media/");

/** Which language a pathname belongs to. */
export function localeOf(pathname: string): Locale {
  return pathname === EN_PREFIX || pathname.startsWith(`${EN_PREFIX}/`) ? "en" : "ko";
}

/**
 * Site-internal href for a locale: "/contact?type=rehab" becomes "/en/contact?type=rehab", "/#aged" becomes "/en#aged".
 * Hash-only links, external links, mailto and the Korean-only caregiver app are returned unchanged.
 */
export function localizeHref(href: string, locale: Locale): string {
  if (locale === "ko" || !href.startsWith("/") || href.startsWith("//")) return href;
  const cut = href.search(/[?#]/);
  const path = cut === -1 ? href : href.slice(0, cut);
  const rest = cut === -1 ? "" : href.slice(cut);
  if (isShared(path) || localeOf(path) === "en") return href;
  return (path === "/" ? EN_PREFIX : EN_PREFIX + path) + rest;
}

/** Deep copy of a content object with every `href` value localised. Content must be plain data. */
export function localizeLinks<T>(content: T, locale: Locale): T {
  if (locale === "ko") return content;
  const walk = (value: unknown, key?: string): unknown => {
    if (typeof value === "string") return key === "href" ? localizeHref(value, locale) : value;
    if (Array.isArray(value)) return value.map((item) => walk(item));
    if (value !== null && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k)]));
    }
    return value;
  };
  return walk(content) as T;
}

/** The same page in the other language. */
export function switchLocalePath(pathname: string, target: Locale): string {
  const current = localeOf(pathname);
  if (current === target) return pathname;
  if (target === "en") return localizeHref(pathname, "en");
  const stripped = pathname.slice(EN_PREFIX.length);
  return stripped === "" ? "/" : stripped;
}

/** `alternates` block for a page's metadata; `path` is the Korean path, e.g. "/product". */
export function languageAlternates(path: string, locale: Locale) {
  const en = localizeHref(path, "en");
  return { canonical: locale === "en" ? en : path, languages: { ko: path, en } };
}
