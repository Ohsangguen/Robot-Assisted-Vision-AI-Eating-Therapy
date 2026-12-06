import type { CaregiverWebContent } from "@/components/mealo/sections/CaregiverWebSection";
import { DEMO_NOTE, ONE_LINE_SENTENCES } from "../universal/caregiver";

export const caregiver: CaregiverWebContent = {
  eyebrow: "보호자 웹",
  title: ["살펴볼 분이 먼저 보입니다.", "같은 기록으로 함께 이야기합니다."],
  primary: { label: "보호자 웹 열어보기", href: "/app" },
  secondary: { label: "데이터 원칙", href: "/data-principles" },
  tabs: [
    { view: "today", label: "살펴볼 분", caption: "최근 5끼에서 덜 씹고 삼키거나, 빨리 먹거나, 많이 남긴 분을 따로 모아 보여 줍니다." },
    { view: "report", label: "리포트", caption: "기간 동안의 씹는 모습을 문장과 그래프로 정리합니다." },
    { view: "meal", label: "한 입씩", caption: "한 끼를 한 입 단위로 펼쳐, 어느 입에서 덜 씹고 삼켰는지 봅니다." },
  ],
  left: {
    title: ["매일의 식사는", "살펴볼 분부터"],
    copy: "덜 씹고 삼키거나 빨리 먹는 분을 먼저 보여 줍니다.",
  },
  right: {
    title: ["상담과 회의는", "리포트 한 장으로"],
    copy: "생활지도사·특수교사·보호자가 같은 기록을 보며 이야기합니다.",
    cta: { label: "리포트 열어보기", href: "/app/report" },
  },
  marquee: {
    title: ["한 사람 한 사람", "한 줄로 알려 줍니다"],
    sentences: ONE_LINE_SENTENCES,
    cta: { label: "보호자 웹에서 보기", href: "/app" },
  },
  privacy: {
    title: ["얼굴 영상은", "남기지 않습니다"],
    badge: "한 입 기록 요약만 남습니다",
    cta: { label: "데이터 원칙", href: "/data-principles" },
  },
  demoNote: DEMO_NOTE,
};
