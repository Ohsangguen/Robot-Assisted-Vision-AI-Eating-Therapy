"use client";

import { useEffect, useRef } from "react";
import s from "./contact.module.css";

export type FaceStyle = "s5" | "s2" | "s4";
/** A situation the controller holds on the character until `until` (performance.now() clock), over what the app reports. */
export type FaceCall = { name: string; until: number };

type LivePlayer = {
  setBase(name: string): void;
  fire(name: string): void;
  chew(): void;
  setStyle(style: FaceStyle): void;
  setCount(n: number, total: number): void;
  draw(now: number): void;
};
/** What the measurement app reports for the subject's screen (chewing_app/web_kid.py, passed on by scripts/analysis/stream_main.py). */
type Report = { base?: string; ev?: string | null; evSeq?: number; n?: number; tot?: number; chewSeq?: number; offline?: boolean };
type FaceWindow = Window & { LivePlayer?: new (el: HTMLElement, opts: { style: FaceStyle; pageBg: boolean }) => LivePlayer };

const SCRIPT = "/vendor/mealo-face/face.js";

function loadFace(): Promise<void> {
  if ((window as FaceWindow).LivePlayer) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = SCRIPT;
    tag.onload = () => resolve();
    tag.onerror = () => reject(new Error("face script failed to load"));
    document.head.appendChild(tag);
  });
}

type Props = { base: string; style: FaceStyle; call: FaceCall | null; onBase?: (name: string) => void };

/**
 * The character, driven by the running measurement app the same way the app's own facekit/live.html is: the base situation,
 * momentary events (intake, praise), the count and each chew come from the app; the face kit and its live player do the drawing.
 */
export function LiveFace({ base, style, call, onBase }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<LivePlayer | null>(null);
  const latest = useRef({ style, call, onBase });
  useEffect(() => {
    latest.current = { style, call, onBase };
    playerRef.current?.setStyle(style);
  });

  useEffect(() => {
    let alive = true;
    let timer = 0;
    let evSeq: number | null = null;
    let chewSeq: number | null = null;
    let shown = "";
    const poll = async () => {
      const player = playerRef.current;
      if (!alive || !player) return;
      try {
        const r = (await (await fetch(`${base}/face`, { cache: "no-store" })).json()) as Report;
        if (alive && !r.offline) {
          if ((r.tot ?? 0) > 0) player.setCount(r.n ?? 0, r.tot ?? 0);
          if (chewSeq !== null && r.chewSeq !== chewSeq) player.chew();
          chewSeq = r.chewSeq ?? null;
          const held = latest.current.call;
          const calling = held && performance.now() < held.until ? held.name : null;
          if (evSeq !== null && r.evSeq !== evSeq && r.ev && !calling) player.fire(r.ev);
          evSeq = r.evSeq ?? null;
          const base = calling ?? r.base ?? "대기";
          player.setBase(base);
          if (base !== shown) latest.current.onBase?.((shown = base));
        }
      } catch {
        // the app is still starting or has ended: keep the last face
      }
      const fill = faceRef.current?.querySelector("svg rect")?.getAttribute("fill");
      if (fill && boxRef.current) boxRef.current.style.background = fill;
      if (alive) timer = window.setTimeout(poll, 80);
    };
    loadFace()
      .then(() => {
        const Player = (window as FaceWindow).LivePlayer;
        if (!alive || !faceRef.current || !Player) return;
        playerRef.current = new Player(faceRef.current, { style: latest.current.style, pageBg: false });
        poll();
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      if (playerRef.current) playerRef.current.draw = () => undefined; // its frame loop has no stop: leave it with nothing to do
      playerRef.current = null;
    };
  }, [base]);

  return (
    <div ref={boxRef} className={s.liveFace}>
      <div ref={faceRef} role="img" aria-label="Mealo 캐릭터 화면" />
    </div>
  );
}
