import type { Locale } from "./locale";

/** Fixed strings of the marketing chrome and widgets (aria labels, button words, notes) per language. */
export type UiStrings = {
  lang: { label: string; names: Record<Locale, string> };
  nav: {
    home: string;
    mainMenu: string;
    audience: string;
    openMenu: string;
    menu: string;
    closeMenu: string;
    explore: string;
    whatItDoes: string;
    learnMore: string;
    appEyebrow: string;
    appCaption: string;
  };
  footer: {
    appKicker: string;
    appTitle: [string, string];
    appCaption: [string, string];
    appPlatforms: string;
    robotTitle: string;
    contact: string;
    email: string;
    rights: string;
  };
  carousel: { prev: string; next: string; slideOf: (n: number, total: number) => string; goTo: (n: number) => string };
  modal: { close: string };
  caregiver: { tablist: string; sample: string };
  closing: { primary: string; mailLine: string };
};

const ko: UiStrings = {
  lang: { label: "언어", names: { ko: "한국어", en: "English" } },
  nav: {
    home: "Mealo 홈",
    mainMenu: "주요 메뉴",
    audience: "대상",
    openMenu: "메뉴 열기",
    menu: "메뉴",
    closeMenu: "메뉴 닫기",
    explore: "둘러보기",
    whatItDoes: "Mealo가 하는 일",
    learnMore: "더 알아보기",
    appEyebrow: "보호자 웹",
    appCaption: "가상 데이터로 둘러보기",
  },
  footer: {
    appKicker: "보호자 웹을 열어 보세요",
    appTitle: ["한 입 한 입,", "함께 봅니다."],
    appCaption: ["가상 데이터로", "둘러보기"],
    appPlatforms: "설치 없이 브라우저에서 열립니다",
    robotTitle: "Mealo 로봇",
    contact: "연락",
    email: "이메일",
    rights: "All rights reserved.",
  },
  carousel: {
    prev: "이전",
    next: "다음",
    slideOf: (n, total) => `${total}개 중 ${n}번째`,
    goTo: (n) => `${n}번째 보기`,
  },
  modal: { close: "닫기" },
  caregiver: { tablist: "보호자 웹 화면", sample: "가상 데이터" },
  closing: { primary: "도입 문의", mailLine: "메일로 바로 보내셔도 됩니다." },
};

const en: UiStrings = {
  lang: { label: "Language", names: { ko: "한국어", en: "English" } },
  nav: {
    home: "Mealo home",
    mainMenu: "Main menu",
    audience: "Who it's for",
    openMenu: "Open menu",
    menu: "Menu",
    closeMenu: "Close menu",
    explore: "Explore",
    whatItDoes: "What Mealo does",
    learnMore: "Learn more",
    appEyebrow: "Caregiver web",
    appCaption: "Explore with sample data",
  },
  footer: {
    appKicker: "Open the caregiver web",
    appTitle: ["Every bite,", "seen together."],
    appCaption: ["Korean demo,", "sample data"],
    appPlatforms: "Opens in your browser. Nothing to install.",
    robotTitle: "The Mealo robot",
    contact: "Contact",
    email: "Email",
    rights: "All rights reserved.",
  },
  carousel: {
    prev: "Previous",
    next: "Next",
    slideOf: (n, total) => `${n} of ${total}`,
    goTo: (n) => `Show slide ${n}`,
  },
  modal: { close: "Close" },
  caregiver: { tablist: "Caregiver web screens", sample: "Sample data" },
  closing: { primary: "Contact us", mailLine: "Or email us directly." },
};

export const UI: Record<Locale, UiStrings> = { ko, en };
