import type { Locale } from "./locale";
import { CONTACT_EMAIL } from "./media";
import { SITE_EN } from "./site.en";

export type SiteLink = { label: string; href: string; desc?: string; sub?: string };
export type SiteLinkGroup = { title: string; links: SiteLink[]; size?: "lg" | "md" };

export const APP_LINK: SiteLink = { label: "보호자 웹 열기", href: "/app" };
export const CONTACT_LINK: SiteLink = { label: "도입 문의", href: "/contact" };

export const AUDIENCE_LINKS: SiteLink[] = [
  { label: "요양·고령", href: "/#aged", desc: "요양원·주간보호의 식사 시간" },
  { label: "재활", href: "/#rehab", desc: "다시 스스로 먹는 연습" },
  { label: "어린이·발달", href: "/#children", desc: "꼭꼭 씹는 습관 만들기" },
  { label: "지적장애인", href: "/intellectual-disability", desc: "거주시설·특수학교 전용 안내" },
];

export const NAV_LINKS: SiteLink[] = [
  { label: "제품", href: "/product" },
  { label: "자주 묻는 질문", href: "/faq" },
  CONTACT_LINK,
];

export const DRAWER_EXPLORE: SiteLink[] = [
  ...AUDIENCE_LINKS.map(({ label, href }) => ({ label, href })),
  { label: "제품", href: "/product" },
  { label: "보호자 웹", href: "/app" },
];

export type DrawerCard = {
  kicker: string;
  name: string;
  href: string;
  eyes: "open" | "happy" | "wink" | "sleepy" | "wide";
  eyeColor: string;
  led: [string, string];
};

export const DRAWER_CARDS: DrawerCard[] = [
  { kicker: "제품", name: "Mealo 만나보기", href: "/product", eyes: "open", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"] },
  { kicker: "안내", name: "꼭꼭 씹기 알림", href: "/#read", eyes: "happy", eyeColor: "#ffd27a", led: ["#ffc671", "#ff9f6b"] },
  { kicker: "칭찬", name: "충분히 씹었어요", href: "/#character", eyes: "wink", eyeColor: "#b8f08a", led: ["#b8f08a", "#6fd6c0"] },
  { kicker: "시작", name: "쓰는 법 세 단계", href: "/#how", eyes: "wide", eyeColor: "#ffb3c7", led: ["#ff9fb8", "#c58bff"] },
  { kicker: "기록", name: "한 입 단위 기록", href: "/#caregiver", eyes: "sleepy", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"] },
];

export const DRAWER_LEARN: SiteLink[] = [
  { label: "자주 묻는 질문", href: "/faq" },
  { label: "데이터 원칙", href: "/data-principles" },
  CONTACT_LINK,
];

export const FOOTER_AUDIENCE: SiteLinkGroup = {
  title: "대상",
  links: AUDIENCE_LINKS.map(({ label, href }) => ({ label, href })),
};

export const FOOTER_PRODUCT: SiteLinkGroup = {
  title: "제품",
  links: [
    { label: "Mealo 만나보기", href: "/product" },
    { label: "구성품", href: "/product#box" },
    { label: "시작하는 세 단계", href: "/product#start" },
    { label: "보호자 웹", sub: "가상 데이터로 둘러보기", href: "/app" },
  ],
};

export const FOOTER_COMPANY: SiteLinkGroup = {
  title: "안내",
  size: "md",
  links: [
    { label: "자주 묻는 질문", href: "/faq" },
    { label: "데이터 원칙", href: "/data-principles" },
  ],
};

export const FOOTER_CONTACT: SiteLinkGroup = {
  title: "문의",
  size: "md",
  links: [
    { label: "도입 문의", href: "/contact" },
    { label: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
  ],
};

export const FOOTER_LEGAL: SiteLink[] = [
  { label: "데이터 원칙", href: "/data-principles" },
  { label: "자주 묻는 질문", href: "/faq" },
  { label: "도입 문의", href: "/contact" },
];

export const SITE_NOTICES: string[] = [
  "Mealo는 식사를 돕는 안내·기록 도구입니다. 진단·치료 판단에 쓰는 도구가 아닙니다.",
  "보호자 웹에 보이는 이용자와 기록은 모두 가상 데이터입니다.",
  "이 사이트의 화면과 영상은 기능을 설명하기 위한 시연 장면이며, 실제 사용 화면과 다를 수 있습니다.",
];

export const SITE_TAGLINE = "씹는 힘을 읽어 안전한 식사를 돕습니다.";
export const SITE_COPYRIGHT = "© 2026 OINS · Mealo";

export type SiteData = {
  home: string;
  app: SiteLink;
  contact: SiteLink;
  audience: SiteLink[];
  nav: SiteLink[];
  drawerExplore: SiteLink[];
  drawerCards: DrawerCard[];
  drawerLearn: SiteLink[];
  footerAudience: SiteLinkGroup;
  footerProduct: SiteLinkGroup;
  footerCompany: SiteLinkGroup;
  footerContact: SiteLinkGroup;
  footerLegal: SiteLink[];
  notices: string[];
  copyright: string;
};

const SITE_KO: SiteData = {
  home: "/",
  app: APP_LINK,
  contact: CONTACT_LINK,
  audience: AUDIENCE_LINKS,
  nav: NAV_LINKS,
  drawerExplore: DRAWER_EXPLORE,
  drawerCards: DRAWER_CARDS,
  drawerLearn: DRAWER_LEARN,
  footerAudience: FOOTER_AUDIENCE,
  footerProduct: FOOTER_PRODUCT,
  footerCompany: FOOTER_COMPANY,
  footerContact: FOOTER_CONTACT,
  footerLegal: FOOTER_LEGAL,
  notices: SITE_NOTICES,
  copyright: SITE_COPYRIGHT,
};

export const SITE: Record<Locale, SiteData> = { ko: SITE_KO, en: SITE_EN };
