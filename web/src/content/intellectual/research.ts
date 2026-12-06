import type { ResearchContent } from "@/components/mealo/sections/ResearchSection";
import { TRUST_CARDS } from "../universal/research";

export const research: ResearchContent = {
  title: ["거주시설과 함께", "현장에서 다듬습니다"],
  lede: "KAIST 연구에서 시작해, 중증장애인거주시설 평강의집의 식사 시간에 도입을 진행하고 있습니다.",
  ariaLabel: "Mealo가 걸어온 길",
  cards: [TRUST_CARDS.facility, TRUST_CARDS.lab, TRUST_CARDS.award],
};
