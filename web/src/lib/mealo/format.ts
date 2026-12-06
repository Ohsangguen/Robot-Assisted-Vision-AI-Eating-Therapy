// 화면에 쓰는 글자 처리 (js/ui.js 의 pct · f1 · dateK · dateS · color).
import { parseYmd } from "./core";
import type { ClientId, Ymd } from "./types";

/** 0~1 → 정수 퍼센트. */
export const pct = (v: number): number => Math.round(v * 100);
/** 소수 한 자리 글자. */
export const f1 = (v: number): string => (Math.round(v * 10) / 10).toFixed(1);

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
/** "11월 19일 (목)" */
export const dateK = (s: Ymd): string => {
  const d = parseYmd(s);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`;
};
/** "11/19" */
export const dateS = (s: Ymd): string => {
  const d = parseYmd(s);
  return `${d.getMonth() + 1}/${d.getDate()}`;
};

const CLIENT_COLORS = ["#27457a", "#2b6b74", "#7b4b76", "#4d6b45", "#8a5560", "#56608a"];
/** 이용자 번호마다 정해진 아바타 색. */
export const clientColor = (id: ClientId): string => CLIENT_COLORS[(Number(id.slice(2)) - 1) % CLIENT_COLORS.length] ?? CLIENT_COLORS[0];

/** 그래프 계열 색. 씹은 정도 = 청록, 먹은 양 = 테라코타, 덜 씹고 삼킨 입 = 호박색, 빨리 먹은 입 = 보라. */
export const SERIES_COLOR = {
  reach: "#008c9e",
  intake: "#bf6a3a",
  early: "#c4841d",
  fast: "#6f63a8",
} as const;
