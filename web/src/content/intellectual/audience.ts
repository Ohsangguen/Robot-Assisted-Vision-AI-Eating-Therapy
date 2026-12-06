import type { AudienceContent } from "@/components/mealo/sections/AudienceSection";
import { SHOT } from "../shots";

export const audience: AudienceContent = {
  chips: ["대상", "지적장애인과 곁에서 돕는 분들"],
  title: ["한 사람마다", "맞춘 한 입"],
  primary: { label: "도입 문의", href: "/contact?type=disability-facility" },
  secondary: { label: "제품 보기", href: "/product" },
  heroShots: [SHOT.sceneDisability, SHOT.faceCloseUp],
  cardsTitle: "이런 곳에서, 이런 분들과",
  cards: [
    {
      name: "거주시설",
      line: "매 끼니, 여러 분을 한 화면에서",
      tag: "평강의집 도입 진행 중",
      href: "/contact?type=disability-facility",
      robot: { eyes: "open", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"], img: SHOT.notYet },
      photo: { shot: SHOT.sceneTable, alt: "그릇과 물컵이 놓인 식탁, 먹는 사람을 바라보는 Mealo의 뒷모습", position: "70% 70%" },
    },
    {
      name: "주간보호",
      line: "낮 동안의 식사 시간에",
      tag: "주간보호시설",
      href: "/contact?type=disability-facility",
      robot: { eyes: "happy", eyeColor: "#ffd27a", led: ["#ffc671", "#ff9f6b"], img: SHOT.turnRight },
    },
    {
      name: "특수학교",
      line: "급식 시간, 선생님 곁에서",
      tag: "발달장애 특수학교",
      href: "/contact?type=special-school",
      robot: { eyes: "wink", eyeColor: "#b8f08a", led: ["#b8f08a", "#6fd6c0"], img: SHOT.lookDown },
      photo: { shot: SHOT.sceneSchool, alt: "도시락을 먹는 학생들의 손과 식탁 위에서 칭찬하는 표정을 띄운 Mealo", position: "70% 60%" },
    },
    {
      name: "생활지도사·특수교사",
      line: "살펴볼 순간만 알려 줍니다",
      tag: "곁에서 돕는 분",
      href: "/app",
      robot: { eyes: "wide", eyeColor: "#ffb3c7", led: ["#ff9fb8", "#c58bff"], img: SHOT.chew },
      photo: { shot: SHOT.sceneDisability, alt: "아이의 식사를 곁에서 돕는 어른과 식탁 위의 Mealo", position: "20% 70%" },
    },
    {
      name: "보호자",
      line: "같은 기록을 보며 이야기합니다",
      tag: "상담 · 회의",
      href: "/app",
      robot: { eyes: "sleepy", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"], img: SHOT.wait },
    },
  ],
  note: "Mealo는 식사를 돕는 안내·기록 도구입니다. 진단·치료 판단에 쓰는 도구가 아닙니다.",
  imageNote: "사진은 이해를 돕기 위한 연출 이미지입니다. 실제 도입 현장을 찍은 사진이 아닙니다.",
  focus: {
    title: ["살피던 행동이", "기록이 됩니다"],
    cta: { label: "보호자 웹 열어보기", href: "/app" },
    cards: [
      {
        title: ["덜 씹고", "삼킨 입"],
        href: "/app",
        tone: "maroon",
        robot: { eyes: "wide", eyeColor: "#ffb3c7", led: ["#ff9fb8", "#c58bff"], img: SHOT.notYet },
        items: [
          { name: "저작 횟수", type: "기록" },
          { name: "한 입의 목표", type: "기준" },
        ],
      },
      {
        title: ["충분히", "씹은 입"],
        href: "/app",
        tone: "teal",
        robot: { eyes: "happy", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"], img: SHOT.slow },
        items: [
          { name: "칭찬", type: "안내" },
          { name: "씹을 때마다 효과음", type: "안내" },
        ],
      },
      {
        title: ["씹는 중에", "또 넣은 입"],
        href: "/app",
        tone: "navy",
        robot: { eyes: "open", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"], img: SHOT.praise },
        items: [
          { name: "숟가락이 들어간 때", type: "기록" },
          { name: "살펴볼 분", type: "보호자 웹" },
        ],
      },
      {
        title: ["빨리 먹은", "한 입"],
        href: "/app",
        tone: "brown",
        robot: { eyes: "wink", eyeColor: "#ffd27a", led: ["#ffc671", "#ff9f6b"], img: SHOT.docking },
        items: [
          { name: "천천히 안내", type: "안내" },
          { name: "입 사이 간격", type: "기록" },
        ],
      },
      {
        title: ["급식 시간의", "한 입 한 입"],
        href: "/app",
        tone: "navy",
        photo: SHOT.lightBar.src,
        items: [
          { name: "한 입 기록", type: "기록" },
          { name: "기간 리포트", type: "보호자 웹" },
        ],
      },
    ],
    caption: "보호자 웹에서 볼 수 있는 기록의 종류입니다. 보호자 웹의 이용자와 기록은 모두 가상 데이터입니다.",
  },
  quality: {
    title: "평소처럼, 스스로 먹습니다",
    cta: { label: "제품 보기", href: "/product" },
    stamp: ["카메라만으로", "몸에 닿지 않아요"],
    photo: { src: SHOT.faceCloseUp.src, alt: "Mealo의 스마트폰 화면에 뜬 두 눈" },
    robot: { eyes: "happy", eyeColor: "#ffd27a", led: ["#ffc671", "#ff9f6b"], img: SHOT.heroSm },
  },
};
