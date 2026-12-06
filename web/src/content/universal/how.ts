import type { HowContent } from "@/components/mealo/sections/HowSection";
import type { BoxItem } from "@/components/mealo/sections/QuickViewModal";
import { VIDEO } from "../media";
import { SHOT } from "../shots";

const VIRTUAL_NOTE = "지금 열어 볼 수 있는 보호자 웹의 이용자와 기록은 모두 가상 데이터입니다.";

export const BOX_ITEMS: BoxItem[] = [
  {
    id: "base",
    chips: [{ label: "로봇", accent: true }, { label: "폰 + 베이스 1대" }],
    name: "Mealo 베이스",
    sub: "스마트폰을 올려 두는 바퀴 달린 받침",
    hint: "눌러서 자세히 보기",
    art: { kind: "robot", look: { img: SHOT.base } },
    detailArt: { kind: "robot", look: { img: SHOT.docking } },
    detail: {
      text: "식탁 위에 놓는 작은 로봇입니다. 스마트폰을 올려 두면 먹는 분 쪽으로 카메라 방향을 맞춥니다.",
      points: ["카메라 방향만 움직이고 몸에는 닿지 않습니다", "스마트폰 한 대와 베이스 한 대면 준비 끝"],
      cta: { label: "제품 자세히 보기", href: "/product" },
    },
  },
  {
    id: "app",
    chips: [{ label: "스마트폰" }, { label: "실시간" }],
    name: "측정 앱",
    sub: "한 입마다 읽고, 화면과 소리로 알려 줍니다",
    hint: "눌러서 자세히 보기",
    art: { kind: "phone", video: VIDEO.faceChew },
    detailArt: { kind: "phone", video: VIDEO.faceMeal },
    detail: {
      text: "읽고 알려 주는 일을 모두 스마트폰 안에서 실시간으로 합니다. 먹는 분은 화면 속 친구만 보면 됩니다.",
      points: ["영상은 폰 안에서만 처리하고 저장하지 않습니다", "밖으로 나가는 것은 한 입별 기록 요약뿐입니다"],
      cta: { label: "데이터 원칙 보기", href: "/data-principles" },
    },
  },
  {
    id: "web",
    chips: [{ label: "보호자" }, { label: "가상 데이터" }],
    name: "보호자 웹",
    sub: "여러 사람을 한 화면에서 봅니다",
    hint: "눌러서 자세히 보기",
    art: { kind: "app", shot: SHOT.appToday, frame: "browser", ratio: "16 / 10", zoom: 1.75, origin: "24% 9%" },
    detailArt: { kind: "app", shot: SHOT.appToday, frame: "browser" },
    detail: {
      text: "식사 중인 사람들의 상태를 한 화면에 모아 보여 줍니다. 살펴봐야 할 때만 표시가 올라옵니다.",
      points: ["한 사람이 여러 명을 한 화면에서", "식사가 끝나면 한 입별 기록으로 이어집니다"],
      note: VIRTUAL_NOTE,
      cta: { label: "보호자 웹 열어보기", href: "/app" },
    },
  },
  {
    id: "report",
    chips: [{ label: "기록" }, { label: "가상 데이터" }],
    name: "리포트",
    sub: "한 입 단위 기록이 남습니다",
    hint: "눌러서 자세히 보기",
    art: { kind: "app", shot: SHOT.appReport, frame: "doc", ratio: "1 / 1.02", zoom: 1.5, origin: "0% 0%" },
    detailArt: { kind: "app", shot: SHOT.appReport, frame: "doc", ratio: "100 / 72" },
    detail: {
      text: "식사가 끝나면 한 입마다 씹은 횟수와 상태가 기록으로 남습니다. 짐작 대신 기록을 보고 이야기할 수 있습니다.",
      points: ["먹은 양은 다 먹음부터 안 먹음까지 5단계로", "식이·지도 계획을 세울 때 근거로"],
      note: VIRTUAL_NOTE,
      cta: { label: "보호자 웹에서 보기", href: "/app" },
    },
  },
];

export const HOW_LEGAL = [
  "Mealo는 안내와 기록을 돕는 도구이며, 진단·치료 판단에 쓰는 도구가 아닙니다.",
  "영상은 스마트폰 안에서만 처리하고 저장하지 않습니다.",
  "보호자 웹의 이용자와 기록은 모두 가상 데이터입니다.",
];

export const how: HowContent = {
  titleLead: "쓰는 법은",
  titleAccent: "세 단계",
  pills: [
    { label: "도입 문의", href: "/contact" },
    { label: "제품 자세히 보기", href: "/product" },
  ],
  heroLook: { eyes: "open", eyeColor: "#ecd880", led: ["#ecd880", "#8fd6ff"], img: SHOT.hero },
  subheadLead: "Mealo를 이루는",
  subheadAccent: "네 가지",
  openLabel: "자세히 보기",
  items: BOX_ITEMS,
  cardsNote: "보호자 웹과 리포트에 보이는 이용자와 기록은 모두 가상 데이터입니다.",
  steps: [
    { label: "올려 둔다", body: "식탁 위에 Mealo를 올려 두고 스마트폰을 끼웁니다.", icon: "robot" },
    { label: "평소처럼 먹는다", body: "먹는 분은 평소처럼 스스로 먹습니다. 화면 속 친구가 한 입마다 알려 줍니다.", icon: "spoon" },
    { label: "기록을 본다", body: "식사가 끝나면 보호자 웹에서 한 입별 기록을 봅니다.", icon: "chart" },
  ],
  billboard: {
    look: { eyes: "happy", eyeColor: "#ecd880", led: ["#ecd880", "#8fd6ff"], img: SHOT.lookDown },
    title: "올려 두고, 평소처럼 먹고, 기록을 봅니다.",
    text: "준비는 스마트폰 한 대와 베이스 한 대면 끝.",
    cta: { label: "도입 문의", href: "/contact" },
  },
  legal: HOW_LEGAL,
};
