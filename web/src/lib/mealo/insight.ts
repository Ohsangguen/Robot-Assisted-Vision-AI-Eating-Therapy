// 한 사람의 기록을 깊게 들여다보는 계산(보호자용 화면). 브라우저 없이 돈다: 기록·음식 표를 인자로 받는다.
// 화면에서는 derive.ts 의 묶음 함수(familyPeriod 등)를 쓰고, 검증은 scripts/verify-insight.mjs 가 이 파일을 직접 부른다.
import { GROUPS, mean, pad } from "./core";
import type { FoodGroup, FoodInfo, FoodLookup, Session, SessionSummary, Ymd } from "./types";

export interface Meal {
  session: Session;
  sum: SessionSummary;
}

// ---------- 음식별 ----------
/** 먹은 비율 기준. 0.3 · 0.55 는 리포트 문장(findings)이 쓰는 값과 같다. 0.85 는 '잘 먹는 음식'용. */
export const RARELY_FRAC = 0.3;
export const LEAVES_FRAC = 0.55;
export const WELL_FRAC = 0.85;
/** 음식별 저작을 말하려면 이만큼은 먹어야 한다(리포트의 chewFoods 와 같은 값). */
export const MIN_CHEW_BITES = 8;

export type FoodBand = "well" | "ok" | "leaves" | "rarely";
export const FOOD_BAND_LABEL: Record<FoodBand, string> = { well: "잘 먹는 음식", ok: "보통", leaves: "남기는 음식", rarely: "거의 먹지 않는 음식" };
export const foodBand = (frac: number): FoodBand => (frac < RARELY_FRAC ? "rarely" : frac < LEAVES_FRAC ? "leaves" : frac >= WELL_FRAC ? "well" : "ok");

export interface FoodStat {
  food: string;
  group: FoodInfo["group"];
  /** 식단에 나온 횟수 */
  n: number;
  served: number;
  eaten: number;
  /** 먹은 g ÷ 차린 g */
  frac: number;
  band: FoodBand;
  /** 씹는 음식으로 센 입 수(기준이 있는 입) */
  bites: number;
  /** 한 입 평균 저작 수 · 평균 기준 */
  chews: number;
  target: number;
  /** min(1.2, 저작 ÷ 기준)의 평균. 씹는 입이 없으면 null */
  chewRatio: number | null;
  /** 덜 씹고 삼킨 입의 비율 */
  early: number;
}

/** 음식별 먹은 양과 저작. 먹은 비율이 높은 것부터. */
export function foodStats(sessions: Session[], foodInfo: FoodLookup): FoodStat[] {
  const by = new Map<string, { n: number; served: number; eaten: number; chews: number[]; targets: number[]; ratios: number[]; early: number }>();
  const slot = (food: string) => {
    let v = by.get(food);
    if (!v) by.set(food, (v = { n: 0, served: 0, eaten: 0, chews: [], targets: [], ratios: [], early: 0 }));
    return v;
  };
  sessions.forEach((s) => {
    s.items.forEach((i) => {
      const v = slot(i.food);
      v.n++;
      v.served += i.served;
      v.eaten += i.eaten;
    });
    s.bites.forEach((b) => {
      if (!b.target) return;
      const v = slot(b.food);
      v.chews.push(b.chews);
      v.targets.push(b.target);
      v.ratios.push(Math.min(1.2, b.chews / b.target));
      if (b.early) v.early++;
    });
  });
  return [...by.entries()]
    .filter(([, v]) => v.n > 0)
    .map(([food, v]) => {
      const frac = v.served ? v.eaten / v.served : 0;
      const bites = v.chews.length;
      return { food, group: foodInfo(food).group, n: v.n, served: v.served, eaten: v.eaten, frac, band: foodBand(frac), bites, chews: mean(v.chews), target: mean(v.targets), chewRatio: bites ? mean(v.ratios) : null, early: bites ? v.early / bites : 0 };
    })
    .sort((a, b) => b.frac - a.frac || a.food.localeCompare(b.food));
}

export interface GroupStat {
  group: FoodGroup;
  served: number;
  eaten: number;
  frac: number;
}
/** 음식 종류별 먹은 비율(GROUPS 순서, 나온 적 있는 종류만). */
export function groupStats(sessions: Session[], foodInfo: FoodLookup): GroupStat[] {
  const by = new Map<string, { served: number; eaten: number }>();
  sessions.forEach((s) =>
    s.items.forEach((i) => {
      const g = foodInfo(i.food).group;
      const v = by.get(g) ?? { served: 0, eaten: 0 };
      v.served += i.served;
      v.eaten += i.eaten;
      by.set(g, v);
    }),
  );
  return GROUPS.flatMap((group) => {
    const v = by.get(group);
    return v ? [{ group, served: v.served, eaten: v.eaten, frac: v.served ? v.eaten / v.served : 0 }] : [];
  });
}

// ---------- 영양(추정) ----------
export interface DayNutrition {
  date: Ymd;
  kcal: number;
  kcalServed: number;
  protein: number;
  proteinServed: number;
}
/** 날짜별 열량·단백질(차린 음식의 값 × 먹은 비율). 오래된 날부터. */
export function nutritionByDay(meals: Meal[]): DayNutrition[] {
  const by = new Map<Ymd, DayNutrition>();
  meals.forEach(({ session: s, sum: m }) => {
    const v = by.get(s.date) ?? { date: s.date, kcal: 0, kcalServed: 0, protein: 0, proteinServed: 0 };
    v.kcal += m.kcal;
    v.kcalServed += m.kcalServed;
    v.protein += m.protein;
    v.proteinServed += m.proteinServed;
    by.set(s.date, v);
  });
  return [...by.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export const nutritionAvg = (list: DayNutrition[]): Omit<DayNutrition, "date"> => ({
  kcal: mean(list.map((d) => d.kcal)),
  kcalServed: mean(list.map((d) => d.kcalServed)),
  protein: mean(list.map((d) => d.protein)),
  proteinServed: mean(list.map((d) => d.proteinServed)),
});

// ---------- 달력 ----------
export type DayTone = "good" | "watch";
export const DAY_TONE_LABEL: Record<DayTone | "none", string> = { good: "잘 먹음", watch: "살펴볼 점 있음", none: "기록 없음" };
export interface ToneRule {
  lowReach: number;
  highFast: number;
  lowIntake: number;
}
/** 한 끼가 어땠는지: '살펴볼 분' 규칙(덜 씹음 · 빨리 먹음 · 많이 남김)에 하나라도 걸리면 watch. */
export const mealTone = (m: SessionSummary, r: ToneRule): DayTone => (m.reach < r.lowReach || m.fast > r.highFast || m.intake < r.lowIntake ? "watch" : "good");

export interface CalDay {
  date: Ymd;
  day: number;
  inMonth: boolean;
}
/** 한 달 달력(일요일부터, 주 단위 줄). month0 = 0~11. */
export function monthGrid(year: number, month0: number): CalDay[][] {
  const first = new Date(year, month0, 1);
  const start = new Date(year, month0, 1 - first.getDay());
  const weeks: CalDay[][] = [];
  for (let w = 0; w < 6; w++) {
    const row: CalDay[] = [];
    for (let d = 0; d < 7; d++) {
      const x = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      row.push({ date: `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`, day: x.getDate(), inMonth: x.getMonth() === month0 });
    }
    if (w && !row.some((c) => c.inMonth)) break;
    weeks.push(row);
  }
  return weeks;
}
