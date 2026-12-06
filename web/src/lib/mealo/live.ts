// 식사 중 화면의 상태 기계(js/live.js 를 옮긴 것). 브라우저·React 없이 돈다.
// 지금은 카메라 측정 앱과 이어져 있지 않아 '가상 재생'(예시 식사를 흘려보냄)과 '직접 세기'(보호자가 버튼으로 셈) 두 가지로 움직인다.
import { CRAM_CHEWS, REACHED_RATIO, clamp, mean, pad } from "./core";
import type { Bite, Client, ClientId, ClientTrait, FoodLookup, Session, Ymd } from "./types";

export type LiveMode = "auto" | "manual";
/** 빠르게 보기 배속 */
export const FAST_SPEED = 8;
/** 덜 씹고 삼킴 · 씹는 중 또 넣음 안내가 떠 있는 시간(초) */
export const WARN_SECONDS = 5;

export interface LiveDeps {
  foodInfo: FoodLookup;
  /** 0 이상 1 미만의 난수 */
  rnd: () => number;
}

export interface LiveState {
  clientId: ClientId;
  trait: ClientTrait;
  foods: string[];
  running: boolean;
  ended: boolean;
  mode: LiveMode;
  speed: number;
  /** 식사 시작 뒤 흐른 초 */
  t: number;
  bites: Bite[];
  cur: Bite | null;
  /** 지금 먹는 음식(고르기 단추) */
  food: string | null;
  nextAt: number;
  /** 스켈레톤의 턱 벌림 · 손 올림 0~1 */
  jaw: number;
  arm: number;
  lastChewAt: number;
  msg: [string, string] | null;
  msgUntil: number;
  /** 가상 재생에서 이 입에 씹을 횟수 */
  plan: number;
}

export function createLive(client: Pick<Client, "id" | "trait">, foods: string[]): LiveState {
  return {
    clientId: client.id,
    trait: client.trait,
    foods,
    running: false,
    ended: false,
    mode: "auto",
    speed: 1,
    t: 0,
    bites: [],
    cur: null,
    food: foods[0] ?? null,
    nextAt: 3,
    jaw: 0,
    arm: 0,
    lastChewAt: -9,
    msg: null,
    msgUntil: 0,
    plan: 0,
  };
}

/** 한 입을 끝낸다. byIntake = 삼키기 전에 다음 입을 넣어서 끝남. */
export function endBite(st: LiveState, byIntake: boolean, deps: LiveDeps): void {
  const b = st.cur;
  if (!b) return;
  const sip = !!deps.foodInfo(b.food).sip;
  const crammed = byIntake && b.chews <= CRAM_CHEWS;
  b.early = !sip && b.chews < b.target * REACHED_RATIO && !crammed;
  b.cram = !sip && crammed;
  st.bites.push(b);
  st.cur = null;
  if (b.early) {
    st.msg = ["덜 씹고 삼켰어요", "다음 한 입은 조금 더 천천히 씹도록 도와주세요"];
    st.msgUntil = st.t + WARN_SECONDS;
  } else if (b.cram) {
    st.msg = ["씹는 중에 또 넣었어요", "입 안의 것을 먼저 삼키도록 도와주세요"];
    st.msgUntil = st.t + WARN_SECONDS;
  }
}

/** 한 입을 넣는다. 씹던 입이 있으면 '또 넣음'으로 끝낸다. */
export function startBite(st: LiveState, food: string, deps: LiveDeps): void {
  if (st.cur) endBite(st, true, deps);
  const info = deps.foodInfo(food);
  const last = st.bites[st.bites.length - 1];
  st.cur = { food, chews: 0, target: info.base, t: Math.round(st.t), gap: last ? Math.round(st.t - last.t) : 0, early: false, cram: false };
  st.plan = info.sip
    ? Math.round(info.base * (0.5 + deps.rnd() * 0.8))
    : Math.max(1, Math.round(info.base * clamp(st.trait.chew + (deps.rnd() - 0.5) * 0.45, 0.2, 1.3)));
  st.arm = 1;
  st.food = food;
}

export function chew(st: LiveState): void {
  if (!st.cur) return;
  st.cur.chews++;
  st.jaw = 1;
  st.lastChewAt = st.t;
}

/** dt 초만큼 시간을 흘린다. 가상 재생이면 예시 식사를 이어 간다. */
export function tick(st: LiveState, dt: number, deps: LiveDeps): void {
  if (!st.running) return;
  const { rnd } = deps;
  st.t += dt;
  st.jaw = Math.max(0, st.jaw - dt * 3.2);
  st.arm = Math.max(0, st.arm - dt * 1.1);
  if (st.mode !== "auto") return;
  if (!st.cur) {
    if (st.t >= st.nextAt && st.foods.length) {
      const pool = st.foods.filter((f) => f !== st.food || rnd() < 0.6);
      startBite(st, pool[Math.floor(rnd() * pool.length)] ?? st.foods[0], deps);
    }
  } else if (st.t - st.cur.t > 1.2 && st.t - st.lastChewAt > 0.62 + rnd() * 0.25) {
    if (st.cur.chews < st.plan) chew(st);
    else {
      endBite(st, false, deps);
      const fast = rnd() < st.trait.fast * 0.55;
      st.nextAt = st.t + (fast ? 3 + rnd() * 4 : 7 + rnd() * 8);
    }
  }
}

// ---------------------------------------------------------------- 보호자가 누르는 것
/** 시작 · 잠시 멈춤 · 다시 시작. 끝났거나 식단이 없으면 아무 일도 없다. */
export function toggleRun(st: LiveState): void {
  if (st.ended || !st.foods.length) return;
  st.running = !st.running;
}
export function setMode(st: LiveState, mode: LiveMode): void {
  st.mode = mode;
}
export function setFast(st: LiveState, on: boolean): void {
  st.speed = on ? FAST_SPEED : 1;
}
/** 지금 먹는 음식 고치기: 씹고 있는 입의 음식과 기준도 함께 바뀐다. */
export function pickFood(st: LiveState, food: string, deps: LiveDeps): void {
  st.food = food;
  if (st.cur) {
    st.cur.food = food;
    st.cur.target = deps.foodInfo(food).base;
  }
}
/** 직접 세기: 한 입 넣음 */
export function manualIntake(st: LiveState, deps: LiveDeps): void {
  if (st.running && st.food) startBite(st, st.food, deps);
}
/** 직접 세기: 씹음 +1 (입이 비어 있으면 한 입 넣은 것으로 친다) */
export function manualChew(st: LiveState, deps: LiveDeps): void {
  if (!st.running) return;
  if (!st.cur && st.food) startBite(st, st.food, deps);
  chew(st);
}
/** 직접 세기: 삼킴 */
export function manualSwallow(st: LiveState, deps: LiveDeps): void {
  if (st.running) endBite(st, false, deps);
}
/** 식사 끝내기: 씹던 입을 마무리하고 멈춘다. 저장은 `buildLiveSession` + `addSession`. */
export function finish(st: LiveState, deps: LiveDeps): void {
  if (st.cur) endBite(st, false, deps);
  st.running = false;
  st.ended = true;
}

// ---------------------------------------------------------------- 화면에 쓸 말(보호자에게)
export type CueKind = "idle" | "chew" | "ok" | "warn" | "done";
export interface Cue {
  title: string;
  sub: string;
  kind: CueKind;
}

export function cue(st: LiveState): Cue {
  if (st.ended) return { title: "식사를 마쳤어요", sub: "아래에서 먹은 양을 확인하고 저장해 주세요", kind: "done" };
  if (!st.running && st.t === 0)
    return {
      title: "식사를 시작해 주세요",
      sub: st.foods.length ? "시작을 누르면 기록이 시작돼요" : "오늘 식단이 없어요. 식단표에서 먼저 넣어 주세요",
      kind: "idle",
    };
  if (!st.running) return { title: "잠시 멈췄어요", sub: "계속하려면 다시 시작을 눌러 주세요", kind: "idle" };
  if (st.msg && st.t < st.msgUntil && !st.cur) return { title: st.msg[0], sub: st.msg[1], kind: "warn" };
  if (!st.cur) return { title: "다음 한 입을 기다려요", sub: "입 안이 비었는지 살펴봐 주세요", kind: "idle" };
  const left = st.cur.target - st.cur.chews;
  if (!st.cur.target) return { title: "마시는 중이에요", sub: st.cur.food, kind: "ok" };
  if (left > 0) return { title: "씹는 중이에요", sub: `${st.cur.food} · ${left}번 더 씹으면 좋아요`, kind: "chew" };
  return { title: "충분히 씹었어요", sub: `${st.cur.food} · 기준 ${st.cur.target}번을 채웠어요`, kind: "ok" };
}

export type LogTag = "cram" | "early" | "ok" | null;
export const LOG_TAG_LABEL: Record<Exclude<LogTag, null>, string> = { cram: "또 넣음", early: "덜 씹음", ok: "충분" };
export interface LogRow {
  /** 몇 번째 입 */
  n: number;
  food: string;
  chews: number;
  target: number;
  tag: LogTag;
}

/** 화면이 그릴 값 한 벌. 내용이 같으면 `key` 가 같다. */
export interface LiveView {
  key: string;
  cue: Cue;
  running: boolean;
  ended: boolean;
  started: boolean;
  mode: LiveMode;
  fast: boolean;
  food: string | null;
  foods: string[];
  /** 지금 씹는 입(없으면 null) */
  chews: number | null;
  target: number;
  ring: number;
  /** "3분 05초" */
  clock: string;
  /** 한 입 수(씹는 중인 입 포함) */
  biteCount: number;
  /** 씹은 정도 0~1. 씹는 음식을 아직 안 먹었으면 null */
  reach: number | null;
  /** 방금 먹은 입(최근 6입, 새것이 위) */
  log: LogRow[];
  goLabel: string;
}

export function viewOf(st: LiveState): LiveView {
  const c = cue(st);
  const cur = st.cur;
  const sec = Math.floor(st.t);
  const solid = st.bites.filter((b) => b.target);
  const view: Omit<LiveView, "key"> = {
    cue: c,
    running: st.running,
    ended: st.ended,
    started: st.t > 0 || st.cur !== null || st.bites.length > 0,
    mode: st.mode,
    fast: st.speed > 1,
    food: st.food,
    foods: st.foods,
    chews: cur ? cur.chews : null,
    target: cur ? cur.target : 0,
    ring: cur && cur.target ? cur.chews / cur.target : 0,
    clock: `${Math.floor(sec / 60)}분 ${pad(sec % 60)}초`,
    biteCount: st.bites.length + (cur ? 1 : 0),
    reach: solid.length ? mean(solid.map((b) => Math.min(1, b.chews / b.target))) : null,
    log: st.bites
      .slice(-6)
      .reverse()
      .map((b, i) => ({ n: st.bites.length - i, food: b.food, chews: b.chews, target: b.target, tag: b.cram ? "cram" : b.early ? "early" : b.target ? "ok" : null })),
    goLabel: st.running ? "잠시 멈춤" : st.t ? "다시 시작" : "식사 시작",
  };
  const key = [c.title, c.sub, view.running, view.ended, view.mode, view.fast, view.food, view.chews, view.target, sec, view.biteCount, st.bites.length].join("|");
  return { key, ...view };
}

// ---------------------------------------------------------------- 끝내고 저장
/** 한 입 수로 어림한 먹은 비율(0~1): 한 입 = 10 g, 국·음료 22 g. */
export function estimateEaten(st: LiveState, food: string, deps: LiveDeps): number {
  const info = deps.foodInfo(food);
  const n = st.bites.filter((b) => b.food === food).length;
  return clamp((n * (info.sip ? 22 : 10)) / info.g, 0, 1);
}
/** 어림값에 가장 가까운 단계 값(같으면 앞 단계). */
export function nearestLevel(v: number, levels: number[]): number {
  return levels.reduce((a, o) => (Math.abs(o - v) < Math.abs(a - v) ? o : a), levels[0] ?? 1);
}

export interface LiveSaveInput {
  date: Ymd;
  /** "HH:MM" */
  start: string;
  /** 기록 번호 끝자리에만 쓰인다 */
  nowMs: number;
  /** 식단 순서대로 먹은 비율(0~1) */
  fractions: number[];
}
/** 끝난 식사 → 한 끼 기록(저장은 data.ts 의 `addSession`). */
export function buildLiveSession(st: LiveState, input: LiveSaveInput, deps: LiveDeps): Session {
  return {
    id: `S-${input.date.replace(/-/g, "")}-${st.clientId.slice(2)}-L${input.nowMs % 100000}`,
    clientId: st.clientId,
    date: input.date,
    meal: "점심",
    start: input.start,
    durationS: Math.round(st.t),
    items: st.foods.map((food, i) => {
      const g = deps.foodInfo(food).g;
      return { food, served: g, eaten: Math.round(g * (input.fractions[i] ?? 0)) };
    }),
    bites: st.bites,
    source: st.mode === "auto" ? "가상 재생" : "직접 세기",
    stored: "스켈레톤",
  };
}
