"use client";

// 앱 화면 조각의 스타일. 모든 규칙이 app- 로 시작하는 클래스이거나 .mealo-app 아래에만 걸려 있어 소개 페이지에는 영향이 없다.
import "@/components/app/app.css";
import { useEffect, useId, useRef, useState } from "react";
import type { Locale } from "@/content/locale";
import { UI } from "@/content/ui";
import { cn } from "@/lib/utils";
import { clients, label, menu, sessionsOf, summary, today } from "@/lib/mealo/data";
import { buildReport, findings, watchList, weekGlance } from "@/lib/mealo/derive";
import { useMealo } from "@/lib/mealo/store";
import { Chip } from "@/components/app/ui";
import { MealoMark } from "../ui/Logo";
import type { CaregiverWebContent } from "./CaregiverWebSection";
import { VIEW_TITLE, PreviewView, type PreviewData } from "./CaregiverWebSection.views";
import styles from "./CaregiverWebSection.preview.module.css";

/** 앱 화면을 그리는 고정 크기(폰 세로 화면). 기기 폭에 맞춰 통째로 줄인다. */
const CANVAS = { w: 372, h: 502 };

/** 읽기만 한다(localStorage 에 쓰지 않는다). */
function readPreview(): PreviewData | null {
  const watch = watchList();
  const focus = watch[0]?.client ?? clients()[0];
  if (!focus) return null;
  const session = sessionsOf(focus.id)[0] ?? null;
  const report = buildReport(focus.id, 4);
  return {
    date: today(),
    menu: menu(today()),
    total: clients().length,
    watch,
    week: weekGlance(),
    focusId: focus.id,
    focusName: label(focus.id),
    session,
    sum: session ? summary(session) : null,
    report,
    lines: findings(report),
  };
}

/** 폰 틀 + 탭. 마운트 뒤에만 앱 화면을 그리고, 그 전에는 같은 크기의 빈 화면을 둔다. */
export function CaregiverWebPreview({ tabs, note, locale = "ko" }: Pick<CaregiverWebContent, "tabs"> & { note?: string; locale?: Locale }) {
  const ui = UI[locale].caregiver;
  const id = useId();
  const data = useMealo(readPreview);
  const screenRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    const el = screenRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const next = el.clientWidth / CANVAS.w;
      setScale((prev) => (prev !== null && Math.abs(prev - next) < 0.002 ? prev : next));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const tab = tabs[active] ?? tabs[0];
  const ready = data && scale !== null && tab;

  return (
    <div className={styles.preview}>
      <div className={styles.tabs} role="tablist" aria-label={ui.tablist}>
        {tabs.map((t, i) => (
          <button
            key={t.view}
            id={`${id}-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-controls={`${id}-panel`}
            className={styles.tab}
            onClick={() => {
              setActive(i);
              setAuto(false);
            }}
          >
            {t.label}
            {auto && i === active && tabs.length > 1 ? (
              <span className={styles.tabTimer} aria-hidden="true" onAnimationEnd={() => setActive((v) => (v + 1) % tabs.length)} />
            ) : null}
          </button>
        ))}
      </div>

      {note ? <p className={styles.previewNote}>{note}</p> : null}

      <div className={styles.device}>
        <span className={styles.camera} aria-hidden="true" />
        <div ref={screenRef} id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`} className={styles.screen}>
          <p className="mealo-sr">{tab ? `${tab.label}: ${tab.caption} (${ui.sample})` : ""}</p>
          {ready ? (
            <div
              className={cn("mealo mealo-app", styles.canvas)}
              lang="ko"
              data-preview-canvas=""
              data-narrow
              style={{ width: CANVAS.w, height: CANVAS.h, transform: `scale(${scale})` }}
              aria-hidden="true"
            >
              <div className={styles.appBar}>
                <MealoMark size={24} mono="currentColor" />
                <span className={styles.appBarName}>보호자 웹</span>
                <span className={styles.appBarView}>{VIEW_TITLE[tab.view]}</span>
                <Chip tone="demo" className={styles.appBarChip}>
                  가상 데이터
                </Chip>
              </div>
              <div key={tab.view} className={styles.appBody}>
                <PreviewView view={tab.view} data={data} narrow />
              </div>
            </div>
          ) : (
            <div className={styles.placeholder} aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  );
}
