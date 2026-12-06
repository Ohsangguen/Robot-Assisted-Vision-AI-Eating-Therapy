import type { ReadFilmContent } from "@/components/mealo/sections/film/types";

/** Words of the usage film at the top of the read section. Chapter times live in `@/content/usage-film`. */
export const READ_FILM: ReadFilmContent = {
  label: "Mealo 사용 장면 영상",
  videoLabel: "식탁 위의 Mealo가 한 끼 식사를 함께하는 모습을 여섯 장면으로 보여 주는 영상",
  chaptersLabel: "영상 장면",
  play: "영상 재생",
  pause: "영상 멈춤",
  pending: "사용 장면 영상 준비 중",
  films: { child: "어린이", care: "보호시설 이용인" },
  next: "다음 영상",
  note: "시연 영상 · 수치와 보호자 웹 화면은 예시(가상 데이터)",
  chapters: {
    scan: {
      title: "식판을 살펴봅니다",
      text: "오늘 식판의 음식을 알아봅니다.",
      detail: "고개를 숙여 음식을 알아보고, 음식과 먹는 사람에 맞춰 이번 한 입의 목표 횟수를 정합니다.",
    },
    intake: {
      title: "한 입을 알아봅니다",
      text: "숟가락이 들어가는 순간을 알아챕니다.",
      detail: "숟가락이 입에 들어가는 순간을 알아채고, 그때부터 이 한 입을 따로 셉니다.",
    },
    chew: {
      title: "씹는 특징을 읽습니다",
      text: "횟수 · 속도 · 씹는 힘 · 한 입 간격.",
      detail:
        "씹는 모습이 아니라 씹는 특징을 읽습니다. 씹는 힘(저작력)은 영상 속 턱 움직임에서 추정하며, 몸에 붙이는 센서는 없습니다. 같은 횟수라도 힘이 약하면 음식이 덩어리째 넘어가기 쉬워, 횟수와 힘을 함께 봅니다.",
      source: "씹은 횟수 정확도 98~99% · 실제 씹는 힘과의 일치도 0.79~0.85 (오상근·가현욱, KAIST, 2026)",
    },
    guide: {
      title: "천천히, 꼭꼭 안내합니다",
      text: "너무 빠르면 속도를 늦춰 줍니다.",
      detail: "너무 빠르거나 덜 씹었을 때 화면 속 친구가 표정과 소리로 천천히, 꼭꼭 씹도록 안내합니다.",
    },
    alert: {
      title: "살펴볼 순간엔 보호자에게 알립니다",
      text: "덜 씹었거나 너무 빠를 때.",
      detail: "덜 씹은 채 넘겼거나 씹는 중에 또 넣으면 먼저 화면으로 안내하고, 필요할 때 보호자 화면에 알려 살펴볼 순간을 놓치지 않게 돕습니다.",
    },
    stats: {
      title: "기록이 통계가 됩니다",
      text: "먹은 양, 씹은 정도, 영양 섭취 추정.",
      detail: "한 입 한 입의 기록이 먹은 양, 씹은 정도, 덜 씹은 입과 빨리 먹은 입, 열량·단백질 섭취 추정으로 모여 보호자와 가족이 날마다의 변화를 봅니다.",
    },
  },
};
