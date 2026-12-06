import type { CharacterContent } from "@/components/mealo/sections/CharacterSection";
import { VIDEO } from "../media";
import { FACTS_FOOTNOTE, FIELD_FACTS as F, GUIDE_CARDS as G, GUIDE_NOTE, QUIZ_OPTIONS as Q } from "../universal/character";

export const character: CharacterContent = {
  titleLines: ["긴 말 대신", "표정과 소리로"],
  pills: [
    { label: "도입 문의", href: "/contact?type=disability-facility" },
    { label: "보호자 웹 열어보기", href: "/app" },
  ],
  screen: {
    players: [
      { video: VIDEO.robotMeal, ratio: "16 / 9" },
    ],
  },
  subhead: "생활지도사에게는 상태마다 한 문장으로",
  cards: [G.early, G.chewing, G.done, G.empty, G.drink],
  cardsNote: GUIDE_NOTE,
  quiz: { title: "우리 기관에 맞을까요?", options: [Q.facility, Q.school, Q.careHome, Q.rehab] },
  facts: { label: "지적장애인의 식사 시간", slides: [F.watch, F.risk, F.record] },
  footnote: FACTS_FOOTNOTE,
};
