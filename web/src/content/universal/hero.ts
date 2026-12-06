import type { HeroCategory, HeroContent, HeroFeatured } from "@/components/mealo/sections/HeroSection";
import { SHOT } from "../shots";

export const MEET_TILE: HeroFeatured = {
  href: "/product",
  lead: "식탁 위의 작은 로봇",
  accent: "Mealo 만나보기",
  label: "제품 보기",
  art: "robot",
  look: { eyes: "open", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"], img: SHOT.hero },
  hoverLook: { eyes: "happy", eyeColor: "#ffd27a", led: ["#ffc671", "#ff9f6b"] },
};

export const WEB_TILE: HeroFeatured = {
  href: "/app",
  lead: "가상 데이터로 둘러보는",
  accent: "보호자 웹 열어보기",
  label: "바로 열기",
  art: "web",
  look: { eyes: "wink", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"], img: SHOT.praise },
  hoverLook: { eyes: "happy", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"] },
};

/** Lead / word / hover colours of the four category tiles, in order. */
export const CATEGORY_TONES: Pick<HeroCategory, "leadColor" | "wordColor" | "accent" | "look" | "hoverLook" | "visual">[] = [
  {
    visual: { kind: "photo", src: "/media/img/aud-photo-aged.png" },
    leadColor: "rgb(55,85,110)",
    wordColor: "rgb(78,121,158)",
    accent: "rgb(92,140,181)",
    look: { eyes: "open", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#8fd6ff"] },
    hoverLook: { eyes: "happy", eyeColor: "#ffffff", led: ["#ffffff", "#cfe6ff"] },
  },
  {
    visual: { kind: "photo", src: "/media/img/aud-photo-rehab.png" },
    leadColor: "rgb(97,41,36)",
    wordColor: "rgb(138,58,52)",
    accent: "rgb(138,58,52)",
    look: { eyes: "wide", eyeColor: "#ffb3a6", led: ["#ff9f8b", "#ffc671"] },
    hoverLook: { eyes: "happy", eyeColor: "#ffffff", led: ["#ffffff", "#ffd9d0"] },
  },
  {
    visual: { kind: "photo", src: "/media/img/aud-photo-children.png" },
    leadColor: "rgb(46,63,67)",
    wordColor: "rgb(109,141,158)",
    accent: "rgb(109,141,158)",
    look: { eyes: "wink", eyeColor: "#ecd880", led: ["#ecd880", "#8fd6ff"] },
    hoverLook: { eyes: "happy", eyeColor: "#ffffff", led: ["#ffffff", "#f0df8b"] },
  },
  {
    visual: { kind: "photo", src: "/media/img/aud-photo-disability.png" },
    leadColor: "rgb(191,142,94)",
    wordColor: "rgb(113,78,44)",
    accent: "rgb(191,142,94)",
    look: { eyes: "sleepy", eyeColor: "#ffc671", led: ["#ffc671", "#ff9f6b"] },
    hoverLook: { eyes: "happy", eyeColor: "#ffffff", led: ["#ffffff", "#ffe2b8"] },
  },
];

const CATEGORIES = [
  { href: "/#aged", lead: "함께 살피는", word: "요양·고령" },
  { href: "/#rehab", lead: "다시 스스로 먹는", word: "재활" },
  { href: "/#children", lead: "꼭꼭 씹는 습관", word: "어린이·발달" },
  { href: "/intellectual-disability", lead: "곁을 지키는", word: "지적장애" },
];

export const hero: HeroContent = {
  titleLead: "꼭꼭 씹는 한 끼,",
  titleAccent: "Mealo와 함께",
  featured: [MEET_TILE, WEB_TILE],
  categories: CATEGORIES.map((item, i) => ({ ...item, ...CATEGORY_TONES[i] })),
};
