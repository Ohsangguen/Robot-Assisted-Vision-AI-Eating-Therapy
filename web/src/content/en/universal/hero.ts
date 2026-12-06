import type { HeroContent, HeroFeatured } from "@/components/mealo/sections/HeroSection";
import { CATEGORY_TONES, MEET_TILE as MEET_KO, WEB_TILE as WEB_KO } from "@/content/universal/hero";

export const MEET_TILE: HeroFeatured = {
  ...MEET_KO,
  lead: "The little robot on the table",
  accent: "Meet Mealo",
  label: "See the product",
};

export const WEB_TILE: HeroFeatured = {
  ...WEB_KO,
  lead: "Take a look at the",
  accent: "caregiver web",
  label: "Korean demo",
};

const CATEGORIES = [
  { href: "/#aged", lead: "Caring for", word: "older adults" },
  { href: "/#rehab", lead: "Eating again in", word: "rehabilitation" },
  { href: "/#children", lead: "Chewing habits for", word: "children" },
  { href: "/intellectual-disability", lead: "Alongside people with", word: "intellectual disabilities" },
];

export const hero: HeroContent = {
  titleLead: "Every bite well chewed,",
  titleAccent: "with Mealo",
  featured: [MEET_TILE, WEB_TILE],
  categories: CATEGORIES.map((item, i) => ({ ...item, ...CATEGORY_TONES[i] })),
};
