import type { ResearchContent, TrustCard } from "@/components/mealo/sections/ResearchSection";
import { IMG } from "../media";

export const TRUST_CARDS = {
  lab: {
    visual: { kind: "logo", src: IMG.logoSatlab, alt: "KAIST 재활인공지능연구실 로고" },
    role: "연구의 출발",
    points: ["KAIST 융합인재학부", "지도교수 가현욱"],
    name: "KAIST 재활인공지능연구실",
    bio: "식사 중 씹기를 카메라로 읽는 연구가 이 연구실에서 시작됐습니다.",
  },
  award: {
    visual: { kind: "badge", icon: "award" },
    role: "2026 한국재활복지공학회 논문 대회",
    points: ["대상"],
    name: "한국재활복지공학회 대상",
    bio: "Mealo의 연구가 논문 대회에서 가장 높은 상을 받았습니다.",
  },
  facility: {
    visual: { kind: "scene", src: IMG.audScene("table"), alt: "그릇과 물컵이 놓인 식탁, 먹는 사람을 바라보는 Mealo의 뒷모습" },
    role: "현장 협력",
    points: ["중증장애인거주시설", "도입 진행 중"],
    name: "평강의집",
    bio: "시설과 함께 대상자를 정하고, 실제 식사 시간에 도입 중에 있습니다.",
  },
} satisfies Record<string, TrustCard>;

export const research: ResearchContent = {
  title: ["KAIST 연구에서", "시작했습니다"],
  lede: "연구실에서 다듬은 기술이 지금 실제 식사 시간으로 들어가고 있습니다.",
  ariaLabel: "Mealo가 걸어온 길",
  cards: [TRUST_CARDS.lab, TRUST_CARDS.award, TRUST_CARDS.facility],
};
