// 추이 읽기와 '평소와 견주기'(보호자용). 브라우저 없이 돈다. 앞 절반 · 뒤 절반 견주기는 리포트(buildReport)와 같은 방식이다.
import { mean } from "./core";
import type { SessionSummary } from "./types";

export type TrendKey = "reach" | "intake" | "minutes" | "gapMedian" | "early" | "fast" | "cram";

export interface TrendSpec {
  key: TrendKey;
  /** 그래프 제목 */
  label: string;
  /** 문장의 주어("씹은 정도는") */
  topic: string;
  unit: "%" | "분" | "초" | "번";
  /** 이만큼(원래 단위) 달라져야 달라졌다고 말한다. 비율 0.04 는 리포트 문장과 같은 값. */
  step: number;
  /** 어느 쪽이 반가운 변화인가. null 이면 좋고 나쁨을 말하지 않는다. */
  good: "up" | "down" | null;
  /** 추이 문장: 올랐을 때 · 내렸을 때 */
  up: string;
  down: string;
  /** 오늘과 평소 견주기: 클 때 · 작을 때 */
  more: string;
  less: string;
}

export const TRENDS: TrendSpec[] = [
  { key: "reach", label: "씹은 정도", topic: "씹은 정도는", unit: "%", step: 0.04, good: "up", up: "조금씩 더 잘 씹고 있어요", down: "조금 덜 씹고 있어요", more: "높았어요", less: "낮았어요" },
  { key: "intake", label: "먹은 양", topic: "먹은 양은", unit: "%", step: 0.04, good: "up", up: "먹는 양이 조금씩 늘고 있어요", down: "먹는 양이 조금 줄었어요", more: "많았어요", less: "적었어요" },
  { key: "minutes", label: "식사 시간", topic: "식사 시간은", unit: "분", step: 2, good: null, up: "식사 시간이 조금 길어졌어요", down: "식사 시간이 조금 짧아졌어요", more: "길었어요", less: "짧았어요" },
  { key: "gapMedian", label: "한 입 간격", topic: "한 입 간격은", unit: "초", step: 3, good: "up", up: "한 입 사이가 조금 여유로워졌어요", down: "한 입 사이가 조금 짧아졌어요", more: "길었어요", less: "짧았어요" },
  { key: "early", label: "덜 씹고 삼킨 입", topic: "덜 씹고 삼킨 입은", unit: "%", step: 0.04, good: "down", up: "덜 씹고 넘기는 입이 조금 늘었어요", down: "덜 씹고 넘기는 입이 조금 줄었어요", more: "많았어요", less: "적었어요" },
  { key: "fast", label: "빨리 먹은 입", topic: "빨리 먹은 입은", unit: "%", step: 0.04, good: "down", up: "빨리 먹는 입이 조금 늘었어요", down: "빨리 먹는 입이 조금 줄었어요", more: "많았어요", less: "적었어요" },
  { key: "cram", label: "씹는 중 또 넣음", topic: "씹는 중에 또 넣은 횟수는", unit: "번", step: 1, good: "down", up: "씹는 중에 또 넣는 일이 조금 늘었어요", down: "씹는 중에 또 넣는 일이 조금 줄었어요", more: "많았어요", less: "적었어요" },
];

/** 그래프·문장에 쓰는 값(비율은 0~100). */
export const trendValue = (spec: TrendSpec, m: SessionSummary): number => (spec.unit === "%" ? m[spec.key] * 100 : m[spec.key]);
/** "82%" · "16분" · "23초" · "4.7번" */
export function trendText(spec: TrendSpec, raw: number): string {
  if (spec.unit === "%") return `${Math.round(raw * 100)}%`;
  if (spec.unit === "번") return `${(Math.round(raw * 10) / 10).toFixed(1)}번`;
  return `${Math.round(raw)}${spec.unit}`;
}

export type Tone = "good" | "bad" | "neutral";
export interface Trend {
  /** 기록 수 */
  n: number;
  /** 앞 절반 · 뒤 절반 평균(원래 단위) */
  first: number;
  second: number;
  /** few = 기록이 모자람(앞 절반 3끼 미만) */
  dir: "up" | "down" | "flat" | "few";
  tone: Tone;
}

const toneOf = (spec: TrendSpec, dir: "up" | "down"): Tone => (spec.good === null ? "neutral" : spec.good === dir ? "good" : "bad");

/** 기간 앞 절반과 뒤 절반을 견준다. `summaries` 는 오래된 것부터. */
export function trendOf(spec: TrendSpec, summaries: SessionSummary[]): Trend {
  const half = Math.floor(summaries.length / 2);
  const first = mean(summaries.slice(0, half).map((m) => m[spec.key]));
  const second = mean(summaries.slice(half).map((m) => m[spec.key]));
  if (half < 3) return { n: summaries.length, first, second, dir: "few", tone: "neutral" };
  const d = second - first;
  if (Math.abs(d) < spec.step) return { n: summaries.length, first, second, dir: "flat", tone: "neutral" };
  const dir = d > 0 ? "up" : "down";
  return { n: summaries.length, first, second, dir, tone: toneOf(spec, dir) };
}

/** 추이를 한 문장으로. period 예: "지난 2주 동안". */
export function trendReading(spec: TrendSpec, t: Trend, period: string): string {
  if (!t.n) return "이 기간에는 기록이 없어요.";
  if (t.dir === "few") return "기록이 더 쌓이면 흐름을 알려 드릴게요.";
  if (t.dir === "flat") return `${period} 큰 변화 없이 비슷해요(${trendText(spec, t.second)} 안팎).`;
  return `${period} ${t.dir === "up" ? spec.up : spec.down}(${trendText(spec, t.first)} → ${trendText(spec, t.second)}).`;
}

export interface Compare {
  key: TrendKey;
  label: string;
  today: string;
  usual: string;
  dir: "up" | "down" | "same";
  tone: Tone;
  /** "씹은 정도는 평소(82%)보다 낮았어요." */
  text: string;
}

/** 오늘 한 끼를 그 사람의 평소(앞선 끼니들의 평균)와 견준다. 앞선 기록이 없으면 빈 배열. */
export function compareMeal(today: SessionSummary, usual: SessionSummary[]): Compare[] {
  if (!usual.length) return [];
  return TRENDS.map((spec) => {
    const avg = mean(usual.map((m) => m[spec.key]));
    const d = today[spec.key] - avg;
    const dir = Math.abs(d) < spec.step ? "same" : d > 0 ? "up" : "down";
    const usualText = trendText(spec, avg);
    return {
      key: spec.key,
      label: spec.label,
      today: trendText(spec, today[spec.key]),
      usual: usualText,
      dir,
      tone: dir === "same" ? "neutral" : toneOf(spec, dir),
      text: dir === "same" ? `${spec.topic} 평소(${usualText})와 비슷했어요.` : `${spec.topic} 평소(${usualText})보다 ${dir === "up" ? spec.more : spec.less}.`,
    };
  });
}
