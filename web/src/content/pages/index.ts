import type { Metadata } from "next";
import { contact } from "../en/pages/contact";
import { data } from "../en/pages/data-principles";
import { faq } from "../en/pages/faq";
import { product } from "../en/pages/product";
import { languageAlternates, localizeLinks, type Locale } from "../locale";
import { pagesKo } from "./ko";
import type { PageMeta, PagesContent } from "./types";

export const PAGES: Record<Locale, PagesContent> = {
  ko: pagesKo,
  en: localizeLinks<PagesContent>({ product, contact, faq, data }, "en"),
};

/** Route metadata with ko/en alternates; `path` is the Korean path of the page, e.g. "/product". */
export function pageMetadata(meta: Partial<PageMeta>, path: string, locale: Locale): Metadata {
  return { ...meta, alternates: languageAlternates(path, locale) };
}
