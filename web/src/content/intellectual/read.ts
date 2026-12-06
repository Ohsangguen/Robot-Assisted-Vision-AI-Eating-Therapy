import type { ReadContent } from "@/components/mealo/sections/ReadSection";
import { read as base, READ_CARDS } from "../universal/read";
import { READ_FILM } from "../universal/read-film";

const COPY: Record<string, { title?: string; note: string; sub: string }> = {
  "천천히 안내": { title: "급할 땐 천천히", note: "한 입과 한 입 사이가 짧으면", sub: "화면 속 친구가 속도를 늦춥니다" },
  "꼭꼭 씹기 알림": { note: "씹을 때마다 효과음", sub: "글을 몰라도 소리로 따라 합니다" },
  "다 씹으면 칭찬": { note: "이 한 입의 목표를 채우면", sub: "표정과 소리로 칭찬합니다" },
  "한 입 기록": { note: "생활지도사 화면에 자동으로", sub: "덜 씹은 한 입이 기록에 남습니다" },
  "음식 알아보기": { note: "숟가락 위 음식을 보고", sub: "질긴 음식은 더 많이 씹도록" },
  "씹는 힘 읽기": { note: "횟수와 힘을 함께", sub: "약하게 씹은 한 입도 알아챕니다" },
  "몸에 붙이는 것 없음": { note: "카메라만 사용", sub: "낯선 장치 없이 평소처럼" },
};

const FILM = READ_FILM.chapters;

const ORDER = ["천천히 안내", "꼭꼭 씹기 알림", "다 씹으면 칭찬", "한 입 기록", "몸에 붙이는 것 없음", "음식 알아보기", "씹는 힘 읽기"];

export const read: ReadContent = {
  ...base,
  titleAccent: "한 사람 한 사람 함께 봅니다",
  sceneAccent: "지켜볼 사람이 많아도",
  sceneText: "한 입 한 입은 Mealo가 곁에서 읽고 알려 줍니다.",
  sceneBubbles: ["천천히", "충분히 씹었어요"],
  film: {
    ...READ_FILM,
    first: "care",
    chapters: {
      ...FILM,
      scan: { ...FILM.scan, detail: "식판의 음식을 알아보고, 음식과 먹는 사람에 맞춰 이번 한 입의 목표 횟수를 정합니다. 질긴 음식은 더 많이 씹도록 정합니다." },
      intake: { ...FILM.intake, detail: "생활지도사가 다른 사람을 돕는 동안에도 한 입 한 입이 들어가는 순간을 알아챕니다." },
      guide: { ...FILM.guide, text: "급할 땐 표정과 소리로.", detail: "글이나 숫자를 몰라도 따라 할 수 있게, 급하게 먹을 때 화면 속 친구가 표정과 소리로 속도를 늦춥니다." },
      alert: {
        ...FILM.alert,
        title: "살펴볼 순간엔 생활지도사에게 알립니다",
        detail: "덜 씹은 채 넘겼거나 씹는 중에 또 넣으면 먼저 화면으로 안내하고, 필요할 때 생활지도사 화면에 알려 살펴볼 순간을 놓치지 않게 돕습니다.",
      },
    },
  },
  rowTitle: "생활지도사 곁에서 Mealo가 하는 일",
  cards: ORDER.flatMap((title) =>
    READ_CARDS.filter((card) => card.title === title).map((card) => ({ ...card, ...COPY[title] })),
  ),
  app: {
    ...base.app,
    title: "여러 사람을 한 화면에",
    text: "식사 중인 사람들의 한 입 기록이 보호자 웹에 모입니다. 살펴볼 때만 다가가면 됩니다.",
  },
  stat: {
    ...base.stat,
    title: "대신 세어 드립니다",
    text: "여럿을 돌보는 동안에도 씹은 횟수를 놓치지 않습니다. KAIST 연구에서 확인한 정확도입니다.",
    cta: { label: "도입 문의", href: "/contact?type=disability-facility" },
  },
};
