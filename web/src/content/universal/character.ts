import type { CharacterContent, GuideCard } from "@/components/mealo/sections/CharacterSection";
import type { FactSlide } from "@/components/mealo/sections/FactCarousel";
import type { LinkRef } from "@/components/mealo/sections/kit";
import { VIDEO } from "../media";
import { SHOT } from "../shots";

const FIELD_SOURCE = "Mealo 소개 자료에 인용된 수치";

export const FIELD_FACTS: Record<"watch" | "record" | "risk" | "aged" | "workforce", FactSlide> = {
  watch: { text: "보호자 한 사람이 식사 시간에 지켜보는 사람은 5~6명.", source: FIELD_SOURCE },
  record: {
    text: "식사 중에 남는 씹기 기록은 지금 0건.",
    source: FIELD_SOURCE,
    note: "지금의 측정 도구는 검사실에서 한 번 재는 방식입니다",
  },
  risk: { text: "시설 지적장애인의 질식 사망 위험은 일반인의 5.3배.", source: FIELD_SOURCE },
  aged: { text: "미국에서는 한 해 4,100명 넘는 65세 이상 고령자가 질식으로 숨집니다.", source: FIELD_SOURCE },
  workforce: { text: "2030년, 세계 보건인력 1,100만 명이 부족해집니다.", source: "세계보건기구(WHO)" },
};

/** Big and small lines are the exact strings of the functional spec, section 5 (the caregiver's screen); food and counts are virtual.
 * Each card's image is the robot showing the matching state of the confirmed face (the eater's screen). */
export const GUIDE_CARDS: Record<"chewing" | "done" | "early" | "empty" | "drink" | "start", GuideCard> = {
  chewing: {
    state: "씹는 중",
    tag: "안내",
    title: "씹는 중이에요",
    sub: "잡곡밥 · 8번 더 씹으면 좋아요",
    look: { img: SHOT.chew },
  },
  done: {
    state: "기준 도달",
    tag: "칭찬",
    title: "충분히 씹었어요",
    sub: "잡곡밥 · 기준 20번을 채웠어요",
    look: { img: SHOT.praise },
  },
  early: {
    state: "덜 씹고 삼킴",
    tag: "살펴보기",
    title: "덜 씹고 삼켰어요",
    sub: "다음 한 입은 조금 더 천천히 씹도록 도와주세요",
    look: { img: SHOT.notYet },
  },
  empty: {
    state: "입이 빔",
    tag: "기다림",
    title: "다음 한 입을 기다려요",
    sub: "입 안이 비었는지 살펴봐 주세요",
    look: { img: SHOT.wait },
  },
  drink: {
    state: "마시는 중",
    tag: "기록",
    title: "마시는 중이에요",
    sub: "미역국",
    look: { img: SHOT.drink },
  },
  start: {
    state: "시작 전",
    tag: "준비",
    title: "식사를 시작해 주세요",
    sub: "시작을 누르면 기록이 시작돼요",
    look: { img: SHOT.start },
  },
};

export const GUIDE_NOTE = "문구는 보호자 웹의 식사 중 화면 기준이며, 음식과 횟수는 가상 예시입니다.";

export const QUIZ_OPTIONS: Record<"careHome" | "rehab" | "school" | "facility", LinkRef> = {
  careHome: { label: "요양원·주간보호", href: "/contact?type=care-home" },
  rehab: { label: "재활 병원·센터", href: "/contact?type=rehab" },
  school: { label: "특수학교", href: "/contact?type=special-school" },
  facility: { label: "장애인 거주·주간보호 시설", href: "/contact?type=disability-facility" },
};

export const FACTS_FOOTNOTE =
  "수치는 Mealo 소개 자료에 인용된 값입니다. Mealo는 안내하고 기록하는 도구이며, 진단·치료 판단에 쓰는 도구가 아닙니다.";

const G = GUIDE_CARDS;
const F = FIELD_FACTS;
const Q = QUIZ_OPTIONS;

export const character: CharacterContent = {
  titleLines: ["화면 속 친구가", "함께 씹어요"],
  pills: [
    { label: "도입 문의", href: "/contact" },
    { label: "화면 더 보기", href: "/product" },
  ],
  screen: {
    players: [
      { video: VIDEO.robotMeal, ratio: "16 / 9" },
    ],
  },
  subhead: "상태마다 한 문장으로 알려 줍니다",
  cards: [G.chewing, G.done, G.early, G.empty, G.drink, G.start],
  cardsNote: GUIDE_NOTE,
  quiz: { title: "우리 기관에 맞을까요?", options: [Q.careHome, Q.rehab, Q.school, Q.facility] },
  facts: { label: "식사 시간의 현장", slides: [F.watch, F.record, F.risk, F.aged, F.workforce] },
  footnote: FACTS_FOOTNOTE,
};
