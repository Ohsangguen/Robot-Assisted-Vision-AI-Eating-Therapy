import type { HeroContent } from "@/components/mealo/sections/HeroSection";
import { CATEGORY_TONES, MEET_TILE, WEB_TILE } from "../universal/hero";

const CATEGORIES = [
  { href: "#read", lead: "급하게 먹을 때", word: "천천히" },
  { href: "#character", lead: "덜 씹었을 때", word: "꼭꼭" },
  { href: "#how", lead: "쓰는 법은", word: "세 단계" },
  { href: "/contact?type=disability-facility", lead: "우리 기관", word: "도입 문의" },
];

export const hero: HeroContent = {
  titleLead: "스스로 먹는 한 끼,",
  titleAccent: "Mealo가 곁에서",
  featured: [
    { ...MEET_TILE, lead: "생활지도사 곁의 작은 로봇" },
    { ...WEB_TILE, lead: "여러 사람을 한 화면에" },
  ],
  categories: CATEGORIES.map((item, i) => ({ ...item, ...CATEGORY_TONES[i] })),
};
