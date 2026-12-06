"use client";

// React 쪽에서 데이터 계층을 보는 창. 읽기 함수는 data.ts · derive.ts 것을 그대로 쓰고,
// 여기 훅은 "저장된 값이 바뀌면 다시 그린다"와 "마운트 뒤에만 그린다"만 맡는다.
import { useSyncExternalStore } from "react";
import { dataReady, getVersion, isReal, label, namesVisible, notifyChanged, startSync, subscribe, today } from "./data";
import type { ClientId, Ymd } from "./types";

let storageBound = false;
/** 다른 탭에서 mealo.* 칸이 바뀌면(또는 전부 지워지면) 이 탭도 다시 그린다. */
function bindStorageEvents(): void {
  if (storageBound || typeof window === "undefined") return;
  storageBound = true;
  window.addEventListener("storage", (e) => {
    if (e.key === null || e.key.startsWith("mealo.")) notifyChanged();
  });
}

function subscribeStore(listener: () => void): () => void {
  bindStorageEvents();
  startSync();
  return subscribe(listener);
}

/**
 * 서버·하이드레이션 중에는 false, 그 뒤에는 true.
 * 앱 데이터는 전부 이 브라우저와 오늘 날짜에 달려 있으므로, 데이터를 그리는 부분은 이 값이 true 일 때만 그린다.
 */
export function useMounted(): boolean {
  // 실제 모드(앱 서버의 DB)에서는 서버에서 처음 받아 온 뒤에야 true
  return useSyncExternalStore(subscribeStore, dataReady, () => false);
}

const never = (): (() => void) => () => {};
/** 앱 서버의 DB를 쓰는 실제 모드인가(가상 데이터 없음). 서버·하이드레이션 중에는 false. */
export function useReal(): boolean {
  return useSyncExternalStore(never, isReal, () => false);
}

/** 저장된 데이터가 바뀔 때마다(이 탭·다른 탭) 값이 달라지는 숫자. 불러 두기만 해도 컴포넌트가 다시 그려진다. */
export function useMealoVersion(): number {
  return useSyncExternalStore(subscribeStore, getVersion, () => 0);
}

/**
 * 데이터 읽기 훅. 마운트 전에는 null, 그 뒤에는 `read()` 결과. 저장된 값이 바뀌면 다시 읽는다.
 *   const view = useMealo(todayView);
 *   const rec = useMealo(() => session(id));
 * `read` 는 렌더마다 불리므로 가벼워야 한다(data.ts 가 기록·요약을 캐시한다).
 */
export function useMealo<T>(read: () => T): T | null {
  const mounted = useMounted();
  useMealoVersion();
  return mounted ? read() : null;
}

/** '화면에 이름 보이기' 상태. 서버·하이드레이션 중에는 기본값(true). */
export function useNamesVisible(): boolean {
  return useSyncExternalStore(subscribeStore, namesVisible, () => true);
}

/** 화면에 보일 이름(이름 보이기가 꺼져 있으면 번호). 서버·하이드레이션 중에는 번호. */
export function useClientLabel(id: ClientId): string {
  return useSyncExternalStore(
    subscribeStore,
    () => label(id),
    () => id,
  );
}

/** 오늘 날짜. 마운트 전에는 null. */
export function useToday(): Ymd | null {
  const mounted = useMounted();
  return mounted ? today() : null;
}
