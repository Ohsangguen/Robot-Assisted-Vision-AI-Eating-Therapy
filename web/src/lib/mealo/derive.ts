// 여러 화면이 같이 쓰는 규칙(명세 4번). 원본의 pages.js · report.js 에 흩어져 있던 것을 모았다.
// 화면에서 임계값(65%, 85%, 35%, 60% …)을 다시 쓰지 말고 여기 함수를 부를 것.
import { GROUPS, REACHED_RATIO, mean } from "./core";
import { clients, days, foodInfo, menu, sessions, sessionsOf, summary, today } from "./data";
import { f1, pct } from "./format";
import type { Bite, Client, ClientId, FoodGroup, Session, SessionSummary, SummaryKey, Ymd } from "./types";

// ---------------------------------------------------------------- 최근 n끼
export interface Recent {
  /** 이 이용자의 전체 기록 수 */
  n: number;
  reach: number;
  /** 그 앞 n끼의 씹은 정도 */
  reachPrev: number;
  intake: number;
  fast: number;
  early: number;
  minutes: number;
  /** 한 입당 저작 수 */
  chews: number;
}

/** 최근 n끼 평균과 그 앞 n끼의 씹은 정도. */
export function recent(clientId: ClientId, n = 5): Recent {
  const ss = sessionsOf(clientId).map(summary);
  const a = ss.slice(0, n);
  const b = ss.slice(n, 2 * n);
  const avg = (arr: SessionSummary[], k: SummaryKey): number => mean(arr.map((s) => s[k]));
  return {
    n: ss.length,
    reach: avg(a, "reach"),
    reachPrev: avg(b, "reach"),
    intake: avg(a, "intake"),
    fast: avg(a, "fast"),
    early: avg(a, "early"),
    minutes: avg(a, "minutes"),
    chews: avg(a, "chewsPerBite"),
  };
}

export const LOW_REACH = 0.65;
export const GOOD_REACH = 0.85;
export const HIGH_FAST = 0.35;
export const LOW_INTAKE = 0.6;

/** 보호자가 읽을 한 줄 요약. */
export function oneLine(r: Recent): string {
  if (!r.n) return "아직 기록이 없어요";
  const out: string[] = [];
  if (r.reach < LOW_REACH) out.push("덜 씹고 삼키는 편이에요");
  else if (r.reach >= GOOD_REACH) out.push("꼭꼭 잘 씹어요");
  if (r.fast > HIGH_FAST) out.push("빨리 먹는 편이에요");
  if (r.intake < LOW_INTAKE) out.push("남기는 양이 많아요");
  if (!out.length) out.push("무난하게 먹고 있어요");
  return out.join(" · ");
}

/** '살펴볼 분'에 드는가: 기록이 있고 세 조건 중 하나라도 해당. */
export const needsAttention = (r: Recent): boolean => !!r.n && (r.reach < LOW_REACH || r.fast > HIGH_FAST || r.intake < LOW_INTAKE);

export interface WatchEntry {
  client: Client;
  recent: Recent;
  line: string;
}
/** 살펴볼 분 목록(최근 5끼 기준). */
export const watchList = (): WatchEntry[] =>
  clients()
    .map((c) => ({ client: c, recent: recent(c.id) }))
    .filter((x) => needsAttention(x.recent))
    .map((x) => ({ ...x, line: oneLine(x.recent) }));

export interface Delta {
  /** 최근 5끼 − 직전 5끼 (0~1 단위) */
  value: number;
  /** 화면에 보일 퍼센트포인트 절댓값 */
  points: number;
  up: boolean;
}
/** 직전 5끼 대비 씹은 정도 증감. 기록이 5끼 이하면 견줄 대상이 없으므로 null. */
export function reachDelta(r: Recent): Delta | null {
  if (r.n <= 5) return null;
  const d = r.reach - r.reachPrev;
  return { value: d, points: Math.abs(pct(d)), up: d >= 0 };
}

/** 막대 색 단계: 50% 미만 low, 75% 미만 warn, 그 밖 ok. */
export type Level = "ok" | "warn" | "low";
export const levelOf = (v: number): Level => (v < 0.5 ? "low" : v < 0.75 ? "warn" : "ok");

// ---------------------------------------------------------------- 오늘
export interface TodayRow {
  client: Client;
  /** 오늘 마친 식사 기록. 없으면 식사 전. */
  session: Session | null;
  recent: Recent;
  line: string;
}
export interface TodayView {
  date: Ymd;
  menu: string[];
  rows: TodayRow[];
  doneCount: number;
}
export function todayView(): TodayView {
  const date = today();
  const done = sessions().filter((s) => s.date === date);
  const rows = clients().map((c) => {
    const r = recent(c.id);
    return { client: c, session: done.find((x) => x.clientId === c.id) ?? null, recent: r, line: oneLine(r) };
  });
  return { date, menu: menu(date), rows, doneCount: done.length };
}

export interface DailyMeans {
  days: Ymd[];
  /** 그날 기록들의 먹은 양 평균(%). 기록이 없으면 null. */
  intake: Array<number | null>;
  /** 그날 기록들의 씹은 정도 평균(%). 기록이 없으면 null. */
  reach: Array<number | null>;
}
/** 날짜별 전체 이용자 평균. */
export function dailyMeans(dayList: Ymd[]): DailyMeans {
  const per = dayList.map((d) =>
    sessions()
      .filter((s) => s.date === d)
      .map(summary),
  );
  return {
    days: dayList,
    intake: per.map((ss) => (ss.length ? mean(ss.map((s) => s.intake)) * 100 : null)),
    reach: per.map((ss) => (ss.length ? mean(ss.map((s) => s.reach)) * 100 : null)),
  };
}
/** 이번 주 한눈에: 최근 평일 5일. */
export const weekGlance = (): DailyMeans => dailyMeans(days().slice(-5));

// ---------------------------------------------------------------- 기록 한 끼
export type BiteStatus = "ok" | "early" | "cram" | "sip";
/** 한 입 상태(기록 화면의 막대 색). 원본대로 기준이 0인 입을 국·음료로 본다. */
export const biteStatus = (b: Bite): BiteStatus => (!b.target ? "sip" : b.cram ? "cram" : b.early ? "early" : "ok");
export const BITE_STATUS_LABEL: Record<BiteStatus, string> = {
  ok: "충분히 씹음",
  early: "덜 씹고 삼킴",
  cram: "씹는 중 또 넣음",
  sip: "국·음료",
};

export interface FoodChew {
  food: string;
  bites: number;
  /** 평균 저작 수 */
  chews: number;
  /** 평균 기준. 0이면 씹지 않는 음식. */
  target: number;
  /** chews ÷ target (기준이 0이면 null). 화면에는 min(1, ratio) 로 보인다. */
  ratio: number | null;
}
/** 음식별 저작(기록 한 끼의 표). */
export function chewByFood(s: Session): FoodChew[] {
  const by = new Map<string, Bite[]>();
  s.bites.forEach((b) => {
    const list = by.get(b.food);
    if (list) list.push(b);
    else by.set(b.food, [b]);
  });
  return [...by.entries()].map(([food, bs]) => {
    const target = mean(bs.map((b) => b.target));
    const chews = mean(bs.map((b) => b.chews));
    return { food, bites: bs.length, chews, target, ratio: target ? chews / target : null };
  });
}

// ---------------------------------------------------------------- 기록 직접 넣기 · 먹은 양 5단계
export const EATEN_LEVELS: Array<{ label: string; value: number }> = [
  { label: "다 먹음", value: 1 },
  { label: "거의 다", value: 0.75 },
  { label: "절반", value: 0.5 },
  { label: "조금", value: 0.25 },
  { label: "안 먹음", value: 0 },
];

export interface ManualEntry {
  clientId: ClientId;
  date: Ymd;
  /** 식사 시간(분). 0이나 빈 값이면 20분으로 본다. */
  minutes: number;
  /** 그날 식단 순서대로: 먹은 비율(0~1)과 한 입당 저작 수 */
  foods: Array<{ food: string; frac: number; chews: number }>;
}
/** 보호자가 손으로 적은 값 → 한 끼 기록(저장은 `addSession`). 한 입 = 10 g(국·음료 22 g)으로 어림한다. */
export function buildManualSession(e: ManualEntry, nowMs: number = Date.now()): Session {
  const minutes = e.minutes || 20;
  const items: Session["items"] = [];
  const queue: Array<Omit<Bite, "t" | "gap">> = [];
  e.foods.forEach(({ food, frac, chews }) => {
    const info = foodInfo(food);
    const eaten = Math.round(info.g * frac);
    items.push({ food, served: info.g, eaten });
    const n = Math.round(eaten / (info.sip ? 22 : 10));
    for (let j = 0; j < n; j++) queue.push({ food, chews, target: info.base, early: !info.sip && chews < info.base * REACHED_RATIO, cram: false });
  });
  const gap = Math.max(5, Math.round((minutes * 60) / Math.max(1, queue.length)));
  return {
    id: `S-${e.date.replace(/-/g, "")}-${e.clientId.slice(2)}-H${nowMs % 100000}`,
    clientId: e.clientId,
    date: e.date,
    meal: "점심",
    start: "12:00",
    durationS: minutes * 60,
    items,
    bites: queue.map((b, j) => ({ ...b, t: j * gap, gap })),
    source: "직접 입력",
    stored: "숫자만",
  };
}

// ---------------------------------------------------------------- 리포트
export interface FoodIntake {
  food: string;
  /** 먹은 g ÷ 차린 g */
  frac: number;
  /** 나온 횟수 */
  n: number;
}
export interface Report {
  from: Ymd;
  to: Ymd;
  /** 기간 안의 기록, 오래된 것부터 */
  sessions: Session[];
  summaries: SessionSummary[];
  /** 기간 앞 절반 · 뒤 절반 */
  firstHalf: SessionSummary[];
  secondHalf: SessionSummary[];
  /** 요약 값의 기간 평균 */
  avg: (k: SummaryKey) => number;
  /** 음식 종류별 차린 g · 먹은 g */
  byGroup: Partial<Record<FoodGroup | "기타", { served: number; eaten: number }>>;
  /** GROUPS 순서로 정리한 종류별 먹은 비율 */
  groups: Array<{ group: FoodGroup; frac: number }>;
  /** 2번 이상 나온 음식의 먹은 비율 */
  foods: FoodIntake[];
  /** 8입 이상 먹은 음식의 씹은 정도(낮은 것부터). v 는 최대 1.2 */
  chewFoods: Array<{ food: string; v: number }>;
}

const avgOf = (arr: SessionSummary[], k: SummaryKey): number => mean(arr.map((s) => s[k]));

/** 한 이용자의 기간 요약. weeks = 2 | 4 (평일 5일 × 주). */
export function buildReport(clientId: ClientId, weeks: number): Report {
  const dayList = days();
  const from = dayList[Math.max(0, dayList.length - weeks * 5)];
  const to = dayList[dayList.length - 1];
  const ss = sessionsOf(clientId, from, to).slice().reverse();
  const sm = ss.map(summary);
  const half = Math.floor(ss.length / 2);
  const byGroup: Report["byGroup"] = {};
  const byFood = new Map<string, { served: number; eaten: number; n: number }>();
  ss.forEach((s) =>
    s.items.forEach((i) => {
      const g = foodInfo(i.food).group;
      const gv = (byGroup[g] ??= { served: 0, eaten: 0 });
      gv.served += i.served;
      gv.eaten += i.eaten;
      const fv = byFood.get(i.food) ?? { served: 0, eaten: 0, n: 0 };
      fv.served += i.served;
      fv.eaten += i.eaten;
      fv.n++;
      byFood.set(i.food, fv);
    }),
  );
  const foods = [...byFood.entries()].filter(([, v]) => v.n >= 2).map(([food, v]) => ({ food, frac: v.served ? v.eaten / v.served : 0, n: v.n }));
  const chewBy = new Map<string, number[]>();
  ss.forEach((s) =>
    s.bites.forEach((b) => {
      if (!b.target) return;
      const v = Math.min(1.2, b.chews / b.target);
      const list = chewBy.get(b.food);
      if (list) list.push(v);
      else chewBy.set(b.food, [v]);
    }),
  );
  const chewFoods = [...chewBy.entries()]
    .filter(([, a]) => a.length >= 8)
    .map(([food, a]) => ({ food, v: mean(a) }))
    .sort((a, b) => a.v - b.v);
  const groups = GROUPS.flatMap((group) => {
    const v = byGroup[group];
    return v ? [{ group, frac: v.served ? v.eaten / v.served : 0 }] : [];
  });
  return {
    from,
    to,
    sessions: ss,
    summaries: sm,
    firstHalf: sm.slice(0, half),
    secondHalf: sm.slice(half),
    avg: (k) => avgOf(sm, k),
    byGroup,
    groups,
    foods,
    chewFoods,
  };
}

/** 리포트의 '살펴본 내용' 자동 문장. */
export function findings(R: Report): string[] {
  const { firstHalf: A, secondHalf: B, foods, byGroup } = R;
  const out: string[] = [];
  const reach = R.avg("reach");
  const d = avgOf(B, "reach") - avgOf(A, "reach");
  out.push(
    reach >= GOOD_REACH
      ? `기준에 가깝게 잘 씹습니다(씹은 정도 ${pct(reach)}%).`
      : reach >= LOW_REACH
        ? `기준보다 조금 덜 씹습니다(씹은 정도 ${pct(reach)}%).`
        : `기준보다 많이 덜 씹고 삼킵니다(씹은 정도 ${pct(reach)}%).`,
  );
  if (A.length >= 3 && Math.abs(d) >= 0.04)
    out.push(
      d > 0
        ? `기간 뒤쪽으로 갈수록 더 잘 씹게 되었습니다(${pct(avgOf(A, "reach"))}% → ${pct(avgOf(B, "reach"))}%).`
        : `기간 뒤쪽으로 갈수록 덜 씹습니다(${pct(avgOf(A, "reach"))}% → ${pct(avgOf(B, "reach"))}%). 원인을 살펴봐 주세요.`,
    );
  const fast = R.avg("fast");
  if (fast > HIGH_FAST) out.push(`한 입을 넣고 15초 안에 다음 입을 넣는 일이 잦습니다(${pct(fast)}%). 한 입 사이에 숟가락을 내려놓게 도와주면 좋습니다.`);
  const cram = R.avg("cram");
  if (cram >= 2) out.push(`씹는 중에 또 넣는 일이 한 끼에 평균 ${f1(cram)}번 있습니다.`);
  out.push(`차린 양의 ${pct(R.avg("intake"))}%를 먹습니다.`);
  const low = Object.entries(byGroup)
    .map(([g, v]) => ({ g, f: v.served ? v.eaten / v.served : 0 }))
    .filter((x) => x.f < 0.55)
    .sort((a, b) => a.f - b.f);
  if (low.length) out.push(`${low.map((x) => `${x.g}(${pct(x.f)}%)`).join(", ")}을(를) 많이 남깁니다.`);
  const no = foods
    .filter((x) => x.frac < 0.3)
    .sort((a, b) => a.frac - b.frac)
    .slice(0, 3);
  if (no.length) out.push(`거의 먹지 않는 음식: ${no.map((x) => x.food).join(", ")}.`);
  return out;
}

// ---------------------------------------------------------------- 식단표
import { ymd } from "./core";

/** 오늘이 든 주(월~금)에서 `offset` 주만큼 옮긴 다섯 날. */
export function weekDays(offset = 0, from: Date = new Date()): Ymd[] {
  const base = new Date(from);
  base.setHours(0, 0, 0, 0);
  base.setDate(base.getDate() - ((base.getDay() + 6) % 7) + offset * 7);
  return [0, 1, 2, 3, 4].map((i) => {
    const d = new Date(base);
    d.setDate(d.getDate() + i);
    return ymd(d);
  });
}

/** 하루 고치기: 쉼표나 줄바꿈으로 나눈 음식 이름. */
export const parseFoodList = (text: string): string[] =>
  text
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

/** 한 주 붙여넣기: 한 줄에 하루(앞의 요일 글자는 뗀다), 음식은 쉼표·탭으로 나눈다. 빈 줄은 건너뛰고 닷새까지만. */
export const parseWeekPaste = (text: string): string[][] =>
  text
    .split("\n")
    .map((l) =>
      l
        .replace(/^[월화수목금]\S*\s*[:：]?\s*/, "")
        .split(/[,\t]/)
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .filter((l) => l.length)
    .slice(0, 5);

/** 그날 식단의 열량 합(1인분 기준). */
export const menuKcal = (foods: string[]): number => foods.reduce((a, f) => a + foodInfo(f).kcal, 0);

// ---------- 보호자용(한 사람만) ----------
/** 한 사람의 날짜별 먹은 양·씹은 정도(%). 그날 기록이 없으면 null. */
export function dailyMeansOf(clientId: ClientId, dayList: Ymd[]): DailyMeans {
  const per = dayList.map((d) => sessionsOf(clientId, d, d).map(summary));
  return {
    days: dayList,
    intake: per.map((ss) => (ss.length ? mean(ss.map((s) => s.intake)) * 100 : null)),
    reach: per.map((ss) => (ss.length ? mean(ss.map((s) => s.reach)) * 100 : null)),
  };
}
/** 한 사람의 이번 주(최근 평일 5일). */
export const weekGlanceOf = (clientId: ClientId): DailyMeans => dailyMeansOf(clientId, days().slice(-5));
/** 한 사람의 오늘 기록(없으면 null). */
export const todaySessionOf = (clientId: ClientId): Session | null => sessionsOf(clientId, today(), today())[0] ?? null;

/** 한 끼를 보호자에게 전하는 짧은 말(씹은 모습). */
export function chewPhrase(m: SessionSummary): string {
  if (m.reach < LOW_REACH) return "덜 씹고 넘긴 편이에요";
  if (m.reach >= GOOD_REACH) return "꼭꼭 잘 씹었어요";
  return "무난하게 씹었어요";
}
/** 한 끼를 보호자에게 전하는 짧은 말(먹은 양). */
export function intakePhrase(m: SessionSummary): string {
  if (m.intake < LOW_INTAKE) return "많이 남겼어요";
  if (m.intake >= 0.9) return "거의 다 먹었어요";
  return "적당히 먹었어요";
}

// ---------- 보호자용: 한 사람을 깊게 (계산은 insight.ts · insight-trends.ts) ----------
import { compareMeal, type Compare } from "./insight-trends";
import { mealTone, type DayTone, type Meal } from "./insight";

export type FamilyPeriod = "1" | "2" | "4" | "all";
export const FAMILY_PERIODS: Array<{ value: FamilyPeriod; label: string }> = [
  { value: "1", label: "1주" },
  { value: "2", label: "2주" },
  { value: "4", label: "4주" },
  { value: "all", label: "전체" },
];
/** 추이 문장의 앞머리: "지난 2주 동안". */
export const periodPhrase = (p: FamilyPeriod): string => (p === "all" ? "전체 기간 동안" : `지난 ${p}주 동안`);
export const toFamilyPeriod = (v: string | undefined, fallback: FamilyPeriod = "2"): FamilyPeriod => (v === "1" || v === "2" || v === "4" || v === "all" ? v : fallback);

/** 한 사람의 기간 안 끼니(오래된 것부터). 기간은 평일 5일 × 주, "all" 은 가진 기록 전부. */
export function familyMeals(clientId: ClientId, period: FamilyPeriod): Meal[] {
  const dayList = days();
  const from = period === "all" ? undefined : dayList[Math.max(0, dayList.length - Number(period) * 5)];
  return sessionsOf(clientId, from)
    .slice()
    .reverse()
    .map((s) => ({ session: s, sum: summary(s) }));
}
/** 한 끼가 어땠는지(달력 색): '살펴볼 분'과 같은 기준. */
export const mealToneOf = (m: SessionSummary): DayTone => mealTone(m, { lowReach: LOW_REACH, highFast: HIGH_FAST, lowIntake: LOW_INTAKE });

/** 오늘 한 끼를 그 사람의 앞선 5끼 평균과 견준다. 오늘 기록이 없으면 null. */
export function compareToday(clientId: ClientId): { session: Session; sum: SessionSummary; usualMeals: number; compare: Compare[] } | null {
  const session = todaySessionOf(clientId);
  if (!session) return null;
  const usual = sessionsOf(clientId)
    .filter((s) => s.id !== session.id && s.date < session.date)
    .slice(0, 5)
    .map(summary);
  const sum = summary(session);
  return { session, sum, usualMeals: usual.length, compare: compareMeal(sum, usual) };
}
/** 음식 순위에 넣을 최소 횟수: 리포트처럼 2번 이상 나온 음식만(1주는 한 번씩만 나오므로 1번). */
export const minFoodCount = (p: FamilyPeriod): number => (p === "1" ? 1 : 2);
