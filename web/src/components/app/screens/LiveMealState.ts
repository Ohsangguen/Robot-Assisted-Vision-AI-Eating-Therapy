"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { foodInfo } from "@/lib/mealo/data";
import { EATEN_LEVELS } from "@/lib/mealo/derive";
import {
  buildLiveSession,
  createLive,
  estimateEaten,
  finish,
  manualChew,
  manualIntake,
  manualSwallow,
  nearestLevel,
  pickFood,
  setFast,
  setMode,
  tick,
  toggleRun,
  viewOf,
  type LiveDeps,
  type LiveMode,
  type LiveState,
  type LiveView,
} from "@/lib/mealo/live";
import type { Client, Session, Ymd } from "@/lib/mealo/types";

const deps: LiveDeps = { foodInfo, rnd: Math.random };
const LEVEL_VALUES = EATEN_LEVELS.map((l) => l.value);

export interface LiveMeal {
  view: LiveView;
  /** 스켈레톤이 화면 주사마다 읽는 자세 */
  getPose: () => { jaw: number; arm: number };
  toggle: () => void;
  setMode: (mode: LiveMode) => void;
  setFast: (on: boolean) => void;
  pickFood: (food: string) => void;
  intake: () => void;
  chew: () => void;
  swallow: () => void;
  /** 식사를 끝내고, 식단 순서대로 어림한 먹은 양 단계를 돌려준다 */
  finish: () => number[];
  /** 끝난 식사를 한 끼 기록으로 만든다(저장은 부르는 쪽에서) */
  build: (fractions: number[], date: Ymd) => Session | null;
}

/**
 * 식사 중 화면의 상태. 상태 기계(live.ts)는 ref 안에서 화면 주사마다 돌고,
 * 화면에 보이는 값이 달라졌을 때만 `view` 가 바뀐다. `foods` 는 바뀌지 않는 배열이어야 한다.
 */
export function useLiveMeal(client: Client, foods: string[]): LiveMeal {
  const ref = useRef<LiveState | null>(null);
  const [view, setView] = useState<LiveView>(() => viewOf(createLive(client, foods)));

  const sync = useCallback(() => {
    const st = ref.current;
    if (!st) return;
    const next = viewOf(st);
    setView((prev) => (prev.key === next.key ? prev : next));
  }, []);

  useEffect(() => {
    const st = createLive(client, foods);
    ref.current = st;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      for (let i = 0; i < st.speed; i++) tick(st, dt, deps);
      sync();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ref.current = null;
    };
  }, [client, foods, sync]);

  const getPose = useCallback(() => ({ jaw: ref.current?.jaw ?? 0, arm: ref.current?.arm ?? 0 }), []);

  return useMemo(() => {
    const act = (fn: (st: LiveState) => void) => () => {
      const st = ref.current;
      if (!st) return;
      fn(st);
      sync();
    };
    const withArg =
      <T,>(fn: (st: LiveState, arg: T) => void) =>
      (arg: T) =>
        act((st) => fn(st, arg))();
    return {
      view,
      getPose,
      toggle: act(toggleRun),
      setMode: withArg<LiveMode>(setMode),
      setFast: withArg<boolean>(setFast),
      pickFood: withArg<string>((st, food) => pickFood(st, food, deps)),
      intake: act((st) => manualIntake(st, deps)),
      chew: act((st) => manualChew(st, deps)),
      swallow: act((st) => manualSwallow(st, deps)),
      finish: () => {
        const st = ref.current;
        if (!st) return [];
        finish(st, deps);
        sync();
        return st.foods.map((f) => nearestLevel(estimateEaten(st, f, deps), LEVEL_VALUES));
      },
      build: (fractions, date) => {
        const st = ref.current;
        if (!st) return null;
        return buildLiveSession(st, { date, start: new Date().toTimeString().slice(0, 5), nowMs: Date.now(), fractions }, deps);
      },
    };
  }, [view, sync, getPose]);
}
