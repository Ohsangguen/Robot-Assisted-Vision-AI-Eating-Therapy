import type { ClientId } from "@/lib/mealo/types";

// 보호자 웹의 그래프·아바타 색. 흰 바탕 위에서 고른 값이다.
// 한 그래프에 같이 나오는 짝(먹은 양↔씹은 정도, 덜 씹고 삼킴↔빨리 먹음)은 색각 이상 시뮬레이션에서도 구분된다.

/** 그래프 계열 색. 씹은 정도 = 청록, 먹은 양 = 테라코타, 덜 씹고 삼킨 입 = 호박색, 빨리 먹은 입 = 보라. */
export const SERIES_COLOR = {
  reach: "#008c9e",
  intake: "#bf6a3a",
  early: "#c4841d",
  fast: "#6f63a8",
} as const;

const CLIENT_COLORS = ["#27457a", "#2b6b74", "#7b4b76", "#4d6b45", "#8a5560", "#56608a"];
/** 이용자 번호마다 정해진 아바타 색(흰 글자가 읽히는 어두운 톤). */
export const clientColor = (id: ClientId): string => CLIENT_COLORS[(Number(id.slice(2)) - 1) % CLIENT_COLORS.length] ?? CLIENT_COLORS[0];

/** 보호자용 추이 그래프(그래프마다 한 계열). 앞의 넷은 SERIES_COLOR 와 같다. */
export const TREND_COLOR = {
  reach: SERIES_COLOR.reach,
  intake: SERIES_COLOR.intake,
  early: SERIES_COLOR.early,
  fast: SERIES_COLOR.fast,
  minutes: "#4b5f8a",
  gapMedian: "#3d7a5c",
  cram: "#b0455a",
} as const;
