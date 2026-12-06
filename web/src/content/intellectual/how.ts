import type { HowContent } from "@/components/mealo/sections/HowSection";
import { how as base, HOW_LEGAL } from "../universal/how";

export const how: HowContent = {
  ...base,
  pills: [
    { label: "도입 문의", href: "/contact?type=disability-facility" },
    { label: "제품 자세히 보기", href: "/product" },
  ],
  steps: [
    { label: "미리 고른다", body: "식사 전에 생활지도사가 오늘 함께할 사람과 안내 방식을 고릅니다.", icon: "robot" },
    { label: "평소처럼 먹는다", body: "식사 중에는 한 입마다 읽고 안내합니다. 생활지도사는 화면으로 여러 사람을 함께 봅니다.", icon: "spoon" },
    { label: "기록을 본다", body: "식사 후에는 한 입별 기록을 확인하고 식이·지도 계획에 씁니다.", icon: "chart" },
  ],
  billboard: {
    ...base.billboard,
    title: "식사 전에 고르고, 평소처럼 먹고, 기록을 봅니다.",
    text: "중증장애인거주시설 평강의집과 함께 실제 식사 시간에 도입하고 있습니다.",
    cta: { label: "도입 문의", href: "/contact?type=disability-facility" },
  },
  legal: [...HOW_LEGAL, "평강의집 도입은 현재 진행 중입니다."],
};
