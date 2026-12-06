// 브라우저 없이 돌아가는 계산부(js/data.js 의 순수 부분). 런타임 import 가 없어야 한다:
// scripts/verify-summary.mjs 가 `node --experimental-strip-types` 로 이 파일을 직접 불러 쓴다.
import type { Bite, Client, FoodGroup, FoodInfo, FoodLookup, FoodTable, KeyTable, Session, SessionSummary, Ymd } from "./types";

/** 씨앗 고정 난수(mulberry32): 같은 씨앗이면 같은 가상 데이터. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const pad = (n: number, w = 2): string => String(n).padStart(w, "0");
export const ymd = (d: Date): Ymd => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s: Ymd): Date => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const mean = (a: number[]): number => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/** 충분히 씹었다고 보는 비율(기준 × 0.78), 빨리 먹은 입의 간격(초), 씹는 중 또 넣음의 저작 수. 측정 앱의 값 그대로. */
export const REACHED_RATIO = 0.78;
export const FAST_GAP_S = 15;
export const CRAM_CHEWS = 5;

export const FOODS: FoodTable = {
  쌀밥: { group: "밥", g: 210, kcal: 310, protein: 6, base: 18 },
  잡곡밥: { group: "밥", g: 210, kcal: 300, protein: 7, base: 22 },
  카레라이스: { group: "밥", g: 300, kcal: 430, protein: 12, base: 18 },
  미역국: { group: "국", g: 250, kcal: 60, protein: 4, base: 6, sip: true },
  된장국: { group: "국", g: 250, kcal: 80, protein: 6, base: 6, sip: true },
  소고기무국: { group: "국", g: 250, kcal: 110, protein: 9, base: 8, sip: true },
  계란국: { group: "국", g: 250, kcal: 90, protein: 7, base: 5, sip: true },
  제육볶음: { group: "단백질 반찬", g: 100, kcal: 240, protein: 18, base: 30 },
  닭갈비: { group: "단백질 반찬", g: 100, kcal: 220, protein: 20, base: 30 },
  생선구이: { group: "단백질 반찬", g: 80, kcal: 160, protein: 18, base: 24 },
  계란말이: { group: "단백질 반찬", g: 70, kcal: 130, protein: 9, base: 16 },
  두부조림: { group: "단백질 반찬", g: 80, kcal: 110, protein: 8, base: 14 },
  돈가스: { group: "단백질 반찬", g: 100, kcal: 300, protein: 16, base: 30 },
  어묵볶음: { group: "단백질 반찬", g: 60, kcal: 100, protein: 6, base: 22 },
  시금치나물: { group: "채소 반찬", g: 50, kcal: 35, protein: 2, base: 24 },
  콩나물무침: { group: "채소 반찬", g: 50, kcal: 30, protein: 3, base: 24 },
  감자조림: { group: "채소 반찬", g: 70, kcal: 90, protein: 2, base: 16 },
  오이무침: { group: "채소 반찬", g: 50, kcal: 25, protein: 1, base: 22 },
  멸치볶음: { group: "채소 반찬", g: 20, kcal: 60, protein: 6, base: 28 },
  배추김치: { group: "김치", g: 40, kcal: 12, protein: 1, base: 24 },
  깍두기: { group: "김치", g: 40, kcal: 15, protein: 1, base: 28 },
  사과: { group: "후식", g: 80, kcal: 45, protein: 0, base: 22 },
  바나나: { group: "후식", g: 100, kcal: 90, protein: 1, base: 10 },
  요구르트: { group: "후식", g: 65, kcal: 50, protein: 1, base: 0, sip: true },
};

export const GROUPS: FoodGroup[] = ["밥", "국", "단백질 반찬", "채소 반찬", "김치", "후식"];

/** 표에 없는 음식이 받는 값. */
export const UNKNOWN_FOOD: FoodInfo = { group: "기타", g: 60, kcal: 80, protein: 3, base: 20, custom: true };

export const CLIENTS: Client[] = [
  { id: "M-0001", birthYear: 2009, sex: "남", texture: "일반식", since: "2026-03", trait: { chew: 0.62, fast: 0.55, veg: 0.45, improve: 0.012 } },
  { id: "M-0002", birthYear: 2004, sex: "여", texture: "일반식", since: "2026-03", trait: { chew: 0.95, fast: 0.1, veg: 0.85, improve: 0.0 } },
  { id: "M-0003", birthYear: 1998, sex: "남", texture: "잘게 썬 식", since: "2026-04", trait: { chew: 0.55, fast: 0.7, veg: 0.6, improve: 0.004 } },
  { id: "M-0004", birthYear: 2011, sex: "여", texture: "일반식", since: "2026-05", trait: { chew: 0.8, fast: 0.25, veg: 0.3, improve: 0.006 } },
  { id: "M-0005", birthYear: 1991, sex: "남", texture: "일반식", since: "2026-06", trait: { chew: 0.72, fast: 0.35, veg: 0.7, improve: -0.004 } },
  { id: "M-0006", birthYear: 2006, sex: "여", texture: "잘게 썬 식", since: "2026-09", trait: { chew: 0.88, fast: 0.15, veg: 0.75, improve: 0.003 } },
];

export const DEFAULT_KEYS: KeyTable = {
  "M-0001": { name: "김하준", guardian: "보호자 김○○", room: "햇살반" },
  "M-0002": { name: "이서윤", guardian: "보호자 이○○", room: "햇살반" },
  "M-0003": { name: "박도현", guardian: "보호자 박○○", room: "바람반" },
  "M-0004": { name: "최지우", guardian: "보호자 최○○", room: "햇살반" },
  "M-0005": { name: "정민호", guardian: "보호자 정○○", room: "바람반" },
  "M-0006": { name: "한예린", guardian: "보호자 한○○", room: "바람반" },
};

/** `from`(포함)까지 거슬러 올라가며 모은 평일 n일, 오래된 날부터. */
export function weekdays(n: number, from: Date): Ymd[] {
  const out: Ymd[] = [];
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  while (out.length < n) {
    if (d.getDay() !== 0 && d.getDay() !== 6) out.unshift(ymd(d));
    d.setDate(d.getDate() - 1);
  }
  return out;
}

export const isWeekend = (s: Ymd): boolean => {
  const g = parseYmd(s).getDay();
  return g === 0 || g === 6;
};

const POOL = {
  밥: ["쌀밥", "잡곡밥", "쌀밥", "잡곡밥", "카레라이스"],
  국: ["미역국", "된장국", "소고기무국", "계란국"],
  주: ["제육볶음", "닭갈비", "생선구이", "계란말이", "두부조림", "돈가스", "어묵볶음"],
  부: ["시금치나물", "콩나물무침", "감자조림", "오이무침", "멸치볶음"],
  김치: ["배추김치", "깍두기"],
  후식: ["사과", "바나나", "요구르트"],
};

const dateSeed = (date: Ymd): number => Number(date.replace(/-/g, ""));

/** 가상 식단: 밥 + 국 + 주반찬 + 부반찬 + 김치 (+후식). 주말 처리는 호출하는 쪽에서 한다. */
export function defaultMenu(date: Ymd): string[] {
  const r = rng(dateSeed(date));
  const pick = (a: string[]): string => a[Math.floor(r() * a.length)];
  const m = [pick(POOL.밥), pick(POOL.국), pick(POOL.주), pick(POOL.부), pick(POOL.김치)];
  if (r() < 0.6) m.push(pick(POOL.후식));
  return m;
}

/**
 * 가상 식사 기록 한 끼. 난수를 뽑는 순서가 곧 데이터이므로 줄 순서를 바꾸지 말 것.
 * 식단이 비었거나 결석(6%)이면 null.
 */
export function makeSession(c: Client, date: Ymd, dayIndex: number, foods: string[], foodInfo: FoodLookup): Session | null {
  const r = rng(dateSeed(date) * 7 + Number(c.id.slice(2)) * 131);
  const tr = c.trait;
  if (!foods.length) return null;
  if (r() < 0.06) return null;
  const chewLevel = clamp(tr.chew + tr.improve * dayIndex + (r() - 0.5) * 0.12, 0.35, 1.1);
  const items: Session["items"] = [];
  const queue: Array<{ food: string; order: number }> = [];
  let t = 20 + r() * 40;
  foods.forEach((f) => {
    const info = foodInfo(f);
    let like = 0.92;
    if (info.group === "채소 반찬" || info.group === "김치") like = tr.veg;
    if (info.group === "후식") like = 0.97;
    if (info.group === "국") like = 0.75;
    const eatenFrac = clamp(like + (r() - 0.5) * 0.35, 0, 1);
    const eaten = Math.round(info.g * (eatenFrac < 0.12 ? 0 : eatenFrac));
    items.push({ food: f, served: info.g, eaten });
    const biteG = info.sip ? 22 : 9 + r() * 4;
    const n = Math.round(eaten / biteG);
    for (let i = 0; i < n; i++) queue.push({ food: f, order: r() });
  });
  queue.sort((a, b) => a.order - b.order);
  const bites: Bite[] = queue.map((q) => {
    const info = foodInfo(q.food);
    const target = info.base;
    const ratio = clamp(chewLevel + (r() - 0.5) * 0.45, 0.15, 1.35);
    const chews = info.sip ? Math.round(target * (0.5 + r() * 0.8)) : Math.max(1, Math.round(target * ratio));
    const fast = r() < tr.fast * 0.55;
    const gap = fast ? 5 + r() * 7 : 14 + r() * 16 + chews * 0.25;
    t += gap;
    return {
      food: q.food,
      t: Math.round(t),
      chews,
      target,
      gap: Math.round(gap),
      early: !info.sip && chews < target * REACHED_RATIO,
      cram: !info.sip && fast && r() < 0.45,
    };
  });
  return {
    id: `S-${date.replace(/-/g, "")}-${c.id.slice(2)}`,
    clientId: c.id,
    date,
    meal: "점심",
    start: "12:" + pad(5 + Math.floor(r() * 20)),
    durationS: Math.round(t + 30),
    items,
    bites,
    source: "가상",
    stored: "스켈레톤",
  };
}

/** 원본과 같은 정렬(최근 것이 앞). 비교 함수가 0을 돌려주지 않는 것까지 그대로 둔다. */
export function sortSessions(list: Session[]): Session[] {
  return list.sort((a, b) => (a.date + a.start < b.date + b.start ? 1 : -1));
}

/** 한 끼 요약(명세 4번). 국·음료(sip)는 저작 계산에서 뺀다. */
export function summarize(s: Session, foodInfo: FoodLookup): SessionSummary {
  const solid = s.bites.filter((b) => !foodInfo(b.food).sip);
  const sum = <T>(a: T[], f: (x: T) => number): number => a.reduce((x, y) => x + f(y), 0);
  const served = sum(s.items, (i) => i.served);
  const eaten = sum(s.items, (i) => i.eaten);
  const kcal = sum(s.items, (i) => foodInfo(i.food).kcal * (i.served ? i.eaten / i.served : 0));
  const kcalServed = sum(s.items, (i) => foodInfo(i.food).kcal);
  const protein = sum(s.items, (i) => foodInfo(i.food).protein * (i.served ? i.eaten / i.served : 0));
  const proteinServed = sum(s.items, (i) => foodInfo(i.food).protein);
  const gaps = s.bites.slice(1).map((b) => b.gap);
  return {
    bites: s.bites.length,
    chewsPerBite: solid.length ? sum(solid, (b) => b.chews) / solid.length : 0,
    reach: solid.length ? sum(solid, (b) => Math.min(1, b.chews / Math.max(1, b.target))) / solid.length : 0,
    reached: solid.length ? solid.filter((b) => b.chews >= b.target * REACHED_RATIO).length / solid.length : 0,
    early: solid.length ? solid.filter((b) => b.early).length / solid.length : 0,
    cram: s.bites.filter((b) => b.cram).length,
    fast: gaps.length ? gaps.filter((g) => g < FAST_GAP_S).length / gaps.length : 0,
    gapMedian: gaps.length ? gaps.slice().sort((a, b) => a - b)[Math.floor(gaps.length / 2)] : 0,
    minutes: s.durationS / 60,
    intake: served ? eaten / served : 0,
    kcal,
    kcalServed,
    protein,
    proteinServed,
  };
}

/**
 * 측정 앱의 `<세션>_bites.csv` → 한 끼 기록.
 * 열: idx,t_start,t_end,chews,target,food,tier,force_median_N,factor,reached,ended_by
 * `nowMs` 는 기록 번호 끝자리에만 쓰인다.
 */
export function parseBitesCsv(text: string, clientId: string, date: Ymd, foodInfo: FoodLookup, nowMs: number): Session {
  const rows = text
    .replace(/^﻿/, "")
    .trim()
    .split(/\r?\n/)
    .map((l) => l.split(","));
  const head = rows.shift() ?? [];
  const col = (n: string): number => head.indexOf(n);
  if (col("chews") < 0 || col("t_start") < 0) throw new Error("bites.csv 형식이 아닙니다 (chews, t_start 열이 필요합니다).");
  let prev: number | null = null;
  const bites: Bite[] = [];
  rows.forEach((r) => {
    const t0 = Number(r[col("t_start")]);
    const chews = Number(r[col("chews")]);
    const target = Number(r[col("target")]) || 0;
    if (!isFinite(t0)) return;
    const how = r[col("ended_by")] || "";
    if (how === "drink") return;
    bites.push({
      t: Math.round(t0),
      food: r[col("food")] || "?",
      chews,
      target,
      gap: prev === null ? 0 : Math.round(t0 - prev),
      early: target > 0 && chews < target * REACHED_RATIO && how !== "intake",
      cram: how === "intake" && chews <= CRAM_CHEWS,
    });
    prev = t0;
  });
  const last = rows.length ? Number(rows[rows.length - 1][col("t_end")]) : 0;
  const foods = [...new Set(bites.map((b) => b.food))];
  return {
    id: `S-${date.replace(/-/g, "")}-${clientId.slice(2)}-A${nowMs % 100000}`,
    clientId,
    date,
    meal: "점심",
    start: "12:00",
    durationS: Math.round(last || 0),
    items: foods.map((f) => ({
      food: f,
      served: foodInfo(f).g,
      eaten: Math.min(foodInfo(f).g, bites.filter((b) => b.food === f).length * 10),
    })),
    bites,
    source: "측정 앱",
    stored: "스켈레톤",
  };
}
