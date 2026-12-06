"use client";

import { useEffect, useState } from "react";

/** 컴포넌트 생김새 비교용 스킨(styles/skins.css). 구조와 배치는 그대로이고 <html data-skin> 만 바뀐다. */
const SKINS = [
  { id: "", label: "지금" },
  { id: "toss", label: "토스" },
  { id: "seed", label: "당근" },
  { id: "krds", label: "정부 KRDS" },
  { id: "primer", label: "GitHub" },
] as const;
const KEY = "mealo.skin";

function applySkin(id: string | null): void {
  const root = window.document.documentElement;
  if (id) root.setAttribute("data-skin", id);
  else root.removeAttribute("data-skin");
}

/**
 * 시험용 고르기 막대. 주소에 ?skin=toss 처럼 한 번 붙여 열면 켜지고(그 기기에 기억), ?skin=off 로 끈다.
 * 평소 이용자에게는 보이지 않는다.
 */
export function SkinSwitch() {
  const [skin, setSkin] = useState<string | null>(null);

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("skin");
    let saved: string | null = null;
    try {
      if (asked === "off") window.localStorage.removeItem(KEY);
      else if (asked !== null) window.localStorage.setItem(KEY, asked);
      saved = window.localStorage.getItem(KEY);
    } catch {
      saved = asked === "off" ? null : asked;
    }
    const id = saved !== null && SKINS.some((s) => s.id === saved) ? saved : saved !== null ? "" : null;
    applySkin(id);
    const t = window.setTimeout(() => setSkin(id), 0);
    return () => window.clearTimeout(t);
  }, []);

  if (skin === null) return null;
  const pick = (id: string) => {
    setSkin(id);
    applySkin(id);
    try {
      window.localStorage.setItem(KEY, id);
    } catch {
      /* 기억하지 못해도 이번 화면에서는 바뀐다 */
    }
  };
  return (
    <div className="app-skin app-no-print" role="group" aria-label="디자인 비교">
      {SKINS.map((s) => (
        <button key={s.id || "base"} type="button" aria-pressed={skin === s.id} onClick={() => pick(s.id)}>
          {s.label}
        </button>
      ))}
    </div>
  );
}
