"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { LiveScreens } from "./LiveScreens";
import s from "./contact.module.css";

type Info = { enabled: boolean; running: boolean; base: string; sources: string[] };
type Status = { phase: "loading" | "running" | "ended"; fps: number; log: string; elapsed: number };
/**
 * Hidden panel: click the robot five times within three seconds and the REAL measurement app starts on this
 * computer (camera or a test video), loads its models, and is shown here three ways: 1 its live researcher screen,
 * 2 the character beside the app's mouth and jaw models, 3 the character alone. The character follows the app;
 * the controller holds a chosen situation on it for a few seconds, like the app's caregiver buttons.
 * Works only where the site runs next to the app (see src/app/api/analysis/route.ts).
 */
export function HiddenFiles({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState<Info | null>(null);
  const [source, setSource] = useState("camera");
  const [started, setStarted] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const clicks = useRef<number[]>([]);

  const onClick = () => {
    const now = Date.now();
    clicks.current = [...clicks.current.filter((t) => now - t < 3000), now];
    if (clicks.current.length >= 5) {
      clicks.current = [];
      setOpen(true);
    }
  };

  useEffect(() => {
    if (!open) return;
    fetch("/api/analysis")
      .then((r) => r.json())
      .then((d: Info) => {
        setInfo(d);
        if (d.running) setStarted(true);
      })
      .catch(() => setInfo({ enabled: false, running: false, base: "", sources: [] }));
  }, [open]);

  useEffect(() => {
    if (!started || !info) return;
    const id = window.setInterval(() => {
      fetch(`${info.base}/status`)
        .then((r) => r.json())
        .then((d: Status) => setStatus(d))
        .catch(() => undefined);
    }, 700);
    return () => window.clearInterval(id);
  }, [started, info]);

  const start = async () => {
    setStatus(null);
    await fetch("/api/analysis", { method: "POST", body: JSON.stringify({ action: "start", source: source === "camera" ? undefined : source }) });
    setStarted(true);
  };
  const stop = useCallback(async () => {
    await fetch("/api/analysis", { method: "POST", body: JSON.stringify({ action: "stop" }) }).catch(() => undefined);
    setStarted(false);
    setStatus(null);
  }, []);
  const close = () => {
    if (started) void stop();
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (started) void stop();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, started, stop]);

  const live = started && status?.phase === "running" && info;
  return (
    <>
      <span className={s.robotTap} onClick={onClick}>
        {children}
      </span>
      {open ? (
        <div className={s.liveBack} role="dialog" aria-modal="true" aria-label="실시간 분석 화면">
          <div className={s.livePanel}>
            <div className={s.liveHead}>
              <strong>Mealo 실시간 분석</strong>
              <span className={s.liveMeta}>
                {live ? `실행 중 · ${status.fps} fps` : started ? `모델을 불러오는 중 · ${Math.round(status?.elapsed ?? 0)}초` : "이 컴퓨터에서 측정 앱을 실행합니다"}
              </span>
              <button type="button" className={s.liveClose} onClick={close}>
                닫기
              </button>
            </div>

            {info && !info.enabled ? (
              <p className={s.liveNote}>이 화면은 측정 앱이 설치된 컴퓨터에서 사이트를 열었을 때만 동작합니다.</p>
            ) : !started ? (
              <div className={s.liveSetup}>
                <label>
                  입력
                  <select value={source} onChange={(e) => setSource(e.target.value)}>
                    <option value="camera">이 컴퓨터의 카메라</option>
                    {info?.sources.map((n) => (
                      <option key={n} value={n}>
                        시험 영상 · {n}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="button" className={s.liveStart} onClick={start} disabled={!info}>
                  시작하기
                </button>
                <p className={s.liveNote}>영상은 이 컴퓨터 안에서만 처리되고 밖으로 나가지 않습니다. 모델을 불러오는 데 15초쯤 걸립니다.</p>
              </div>
            ) : live ? (
              <LiveScreens base={info.base}>
                <button type="button" className={s.liveStop} onClick={stop}>
                  끝내기
                </button>
              </LiveScreens>
            ) : (
              <div className={s.liveStage}>
                <p className={s.liveLoading}>{status?.phase === "ended" ? "측정이 끝났습니다." : (status?.log ?? "측정 앱을 시작하는 중")}</p>
                <button type="button" className={s.liveStop} onClick={stop}>
                  끝내기
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
