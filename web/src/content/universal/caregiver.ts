import type { CaregiverWebContent } from "@/components/mealo/sections/CaregiverWebSection";

/** 보호자 웹이 만들어 내는 한 줄 요약 문장(src/lib/mealo/derive.ts 의 oneLine 과 같은 글자). */
export const ONE_LINE_SENTENCES: string[] = [
  "꼭꼭 잘 씹어요",
  "덜 씹고 삼키는 편이에요",
  "빨리 먹는 편이에요",
  "남기는 양이 많아요",
  "무난하게 먹고 있어요",
];

export const DEMO_NOTE = "화면 속 이용자·식단·기록은 모두 예시로 만든 값입니다. 진단·치료 판단에 쓰는 도구가 아닙니다.";

export const caregiver: CaregiverWebContent = {
  eyebrow: "보호자 웹",
  title: ["한 입 한 입이 기록으로.", "살펴볼 분이 먼저 보입니다."],
  primary: { label: "보호자 웹 열어보기", href: "/app" },
  secondary: { label: "데이터 원칙", href: "/data-principles" },
  tabs: [
    { view: "today", label: "오늘", caption: "살펴볼 분을 먼저 보여 주고, 이번 주의 먹은 양과 씹은 정도를 함께 보여 줍니다." },
    { view: "meal", label: "한 입씩", caption: "한 끼를 한 입 단위로 펼쳐 봅니다." },
    { view: "report", label: "리포트", caption: "기간 동안의 기록에서 눈여겨볼 점을 문장으로 정리합니다." },
  ],
  left: {
    title: ["식사 시간에는", "한 화면에서"],
    copy: "여러 분의 식사를 한 화면에서 보고, 살펴볼 때만 다가갑니다.",
  },
  right: {
    title: ["식사가 끝나면", "한 입씩 기록"],
    copy: "씹은 횟수와 숟가락이 들어간 때가 한 입 단위로 남습니다.",
    cta: { label: "보호자 웹 열어보기", href: "/app" },
  },
  marquee: {
    title: ["기록이 쌓이면", "한 줄로 알려 줍니다"],
    sentences: ONE_LINE_SENTENCES,
    cta: { label: "보호자 웹에서 보기", href: "/app" },
  },
  privacy: {
    title: ["영상은 저장하지", "않습니다"],
    badge: "한 입 기록 요약만 남습니다",
    cta: { label: "데이터 원칙", href: "/data-principles" },
  },
  demoNote: DEMO_NOTE,
};
