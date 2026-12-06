import type { AudienceContent } from "@/components/mealo/sections/AudienceSection";
import { SHOT } from "../shots";

export const audience: AudienceContent = {
  chips: ["대상", "네 곳의 식사 시간"],
  title: ["어느 식탁이든", "Mealo 하나로"],
  primary: { label: "도입 문의", href: "/contact" },
  secondary: { label: "제품 보기", href: "/product" },
  heroShots: [SHOT.sceneSchool, SHOT.sceneRehab],
  cardsTitle: "이런 곳에서 씁니다",
  cards: [
    {
      id: "aged",
      name: "요양·고령",
      line: "여러 분의 식사를 한 화면에서",
      tag: "요양원 · 주간보호",
      href: "/contact?type=care-home",
      robot: { eyes: "open", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"], img: SHOT.front },
      photo: { shot: SHOT.sceneAged, alt: "요양 시설 식탁에서 어르신을 돕는 요양보호사와 식탁 위의 Mealo", position: "58% 60%" },
    },
    {
      id: "rehab",
      name: "재활",
      line: "다시 스스로 먹는 연습에",
      tag: "재활 병원 · 센터",
      href: "/contact?type=rehab",
      robot: { eyes: "wink", eyeColor: "#b8f08a", led: ["#b8f08a", "#6fd6c0"], img: SHOT.turnLeft },
      photo: { shot: SHOT.sceneRehab, alt: "수프를 떠먹는 남성과 그릇 옆에서 씹은 횟수를 보여 주는 Mealo", position: "55% 70%" },
    },
    {
      id: "children",
      name: "어린이·발달",
      line: "캐릭터와 함께 꼭꼭 씹기",
      tag: "씹는 습관 만들기",
      href: "/contact?type=other",
      robot: { eyes: "happy", eyeColor: "#ffd27a", led: ["#ffc671", "#ff9f6b"], img: SHOT.kkok },
      photo: { shot: SHOT.sceneChildren, alt: "점심을 먹는 어린이들과 식탁 앞쪽에 놓인 Mealo", position: "30% 80%" },
    },
    {
      id: "disability",
      name: "지적장애",
      line: "한 사람 한 사람에게 맞춘 안내",
      tag: "거주 · 주간보호 시설",
      href: "/intellectual-disability",
      robot: { eyes: "wide", eyeColor: "#ffb3c7", led: ["#ff9fb8", "#c58bff"], img: SHOT.docking },
      photo: { shot: SHOT.sceneDisability, alt: "아이의 식사를 곁에서 돕는 어른과 식탁 위의 Mealo", position: "20% 70%" },
    },
    {
      name: "특수학교",
      line: "급식 시간, 선생님 곁에서",
      tag: "발달장애 특수학교",
      href: "/intellectual-disability",
      robot: { eyes: "sleepy", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"], img: SHOT.chew },
      photo: { shot: SHOT.sceneSchool, alt: "도시락을 먹는 학생들의 손과 식탁 위에서 칭찬하는 표정을 띄운 Mealo", position: "70% 60%" },
    },
  ],
  note: "Mealo는 식사를 돕는 안내·기록 도구입니다. 진단·치료 판단에 쓰는 도구가 아닙니다.",
  imageNote: "사진은 이해를 돕기 위한 연출 이미지입니다. 실제 도입 현장을 찍은 사진이 아닙니다.",
  focus: {
    title: ["누구와 먹든", "같은 한 입"],
    cta: { label: "도입 문의", href: "/contact" },
    cards: [
      {
        title: ["어르신과", "요양보호사"],
        href: "/#aged",
        tone: "brown",
        robot: { img: SHOT.front },
        items: [
          { name: "꼭꼭 씹기 알림", type: "안내" },
          { name: "한 입 기록", type: "기록" },
        ],
      },
      {
        title: ["재활 중인 분과", "치료사"],
        href: "/#rehab",
        tone: "teal",
        robot: { eyes: "wink", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"], img: SHOT.wait },
        items: [
          { name: "천천히 안내", type: "안내" },
          { name: "씹는 힘", type: "기록" },
        ],
      },
      {
        title: ["어린이와", "선생님"],
        href: "/#children",
        tone: "peach",
        robot: { eyes: "happy", eyeColor: "#fff3c4", led: ["#ffe9a8", "#ffb3c7"], img: SHOT.praise },
        items: [
          { name: "칭찬", type: "안내" },
          { name: "씹을 때마다 효과음", type: "안내" },
        ],
      },
      {
        title: ["학생과", "특수교사"],
        href: "/intellectual-disability",
        tone: "navy",
        photo: SHOT.lightBar.src,
        items: [
          { name: "한 입 기록", type: "기록" },
          { name: "음식 알아보기", type: "인식" },
        ],
      },
      {
        title: ["지적장애인과", "생활지도사"],
        href: "/intellectual-disability",
        tone: "navy",
        robot: { eyes: "wide", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"], img: SHOT.start },
        items: [
          { name: "살펴볼 분", type: "보호자 웹" },
          { name: "기간 리포트", type: "보호자 웹" },
        ],
      },
    ],
    caption: "묶음은 이해를 돕기 위한 예시입니다. 어느 곳에서나 같은 기능을 그대로 쓸 수 있습니다.",
  },
  quality: {
    title: "몸에 아무것도 붙이지 않습니다",
    cta: { label: "제품 보기", href: "/product" },
    stamp: ["카메라만으로", "영상은 저장 안 함"],
    photo: { src: SHOT.faceCloseUp.src, alt: "Mealo의 스마트폰 화면에 뜬 두 눈" },
    robot: { eyes: "happy", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"], img: SHOT.heroSm },
  },
};
