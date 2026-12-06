import type { ReadCard, ReadContent } from "@/components/mealo/sections/ReadSection";
import { VIDEO } from "../media";
import { SHOT } from "../shots";
import { READ_FILM } from "./read-film";

export const READ_CARDS: ReadCard[] = [
  {
    href: "/product",
    title: "꼭꼭 씹기 알림",
    note: "씹을 때마다 효과음",
    sub: "한 번 씹을 때마다 함께 셉니다",
    bubble: "냠냠",
    look: { eyes: "open", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"], img: SHOT.chew },
  },
  {
    href: "/product",
    title: "천천히 안내",
    note: "한 입과 한 입 사이",
    sub: "너무 빠르면 속도를 늦춰 줍니다",
    bubble: "천천히",
    look: { eyes: "sleepy", eyeColor: "#ffd27a", led: ["#ffc671", "#ff9f6b"], img: SHOT.slow },
  },
  {
    href: "/product",
    title: "다 씹으면 칭찬",
    note: "이 한 입의 목표를 채우면",
    sub: "기분 좋게 다음 한 입으로",
    bubble: "충분히 씹었어요",
    look: { eyes: "happy", eyeColor: "#b8f08a", led: ["#b8f08a", "#6fd6c0"], img: SHOT.praise },
  },
  {
    href: "/product",
    title: "한 입 기록",
    note: "보호자 화면에 자동으로",
    sub: "짐작 대신 기록으로 이야기합니다",
    look: { eyes: "wink", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"], img: SHOT.wait },
  },
  {
    href: "/product",
    title: "음식 알아보기",
    note: "숟가락 위 음식을 보고",
    sub: "음식마다 목표 횟수를 다르게",
    look: { eyes: "wide", eyeColor: "#ffb3c7", led: ["#ff9fb8", "#c58bff"], img: SHOT.spoon },
  },
  {
    href: "/product",
    title: "씹는 힘 읽기",
    note: "횟수와 힘을 함께",
    sub: "약하게 씹은 한 입도 알아챕니다",
    look: { eyes: "open", eyeColor: "#ffc671", led: ["#ffc671", "#ffe2b8"], img: SHOT.kkok },
  },
  {
    href: "/data-principles",
    title: "몸에 붙이는 것 없음",
    note: "카메라만 사용",
    sub: "평소처럼 스스로 먹습니다",
    chip: "영상 비저장",
    look: { eyes: "happy", eyeColor: "#8fd6ff", led: ["#8fd6ff", "#e4ff8b"], img: SHOT.turnLeft },
  },
];

export const READ_SOURCE =
  "출처: 오상근·가현욱, \"맞춤형 섭식행동 치료를 위한 로봇 보조 비전 AI 시스템\", KAIST, 2026. Mealo는 진단·치료 판단에 쓰는 도구가 아닙니다.";

export const read: ReadContent = {
  titleLead: "식탁 위에 올려 두면,",
  titleAccent: "한 입 한 입 함께 봅니다",
  sceneAccent: "카메라만으로",
  sceneText: "씹는 횟수와 힘을 읽고, 화면 속 친구가 부드럽게 알려 줍니다.",
  cta: { label: "Mealo 만나보기", href: "/product" },
  sceneLook: { eyes: "open", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"], img: SHOT.hero },
  film: READ_FILM,
  sceneBubbles: ["냠냠", "충분히 씹었어요"],
  rowTitle: "식사 시간에 Mealo가 하는 일",
  cards: READ_CARDS,
  cardsNote: "안내 문구는 예시입니다. 영상은 스마트폰 안에서만 처리하고 저장하지 않습니다.",
  app: {
    title: "보호자는 한 화면으로",
    text: "한 입마다 읽은 기록이 보호자 웹에 모입니다. 살펴볼 때만 다가가면 됩니다.",
    cta: { label: "보호자 웹 열어보기", href: "/app" },
    video: VIDEO.analysisShort,
    caption: "분석 화면 시연 녹화 · 보호자 웹은 가상 데이터",
  },
  stat: {
    title: "한 번 한 번 정확하게",
    text: "씹은 횟수를 세는 정확도입니다. KAIST 연구에서 확인했습니다.",
    cta: { label: "제품 보기", href: "/product" },
    rolled: "98",
    rest: "~99",
    unit: "%",
    label: "씹은 횟수 정확도",
    award: { kicker: "2026 한국재활복지공학회 논문 대회", title: "대상 수상" },
    look: { eyes: "happy", eyeColor: "#ffffff", led: ["#ffffff", "#ffe2b8"], img: SHOT.front },
  },
  footnote: READ_SOURCE,
};
