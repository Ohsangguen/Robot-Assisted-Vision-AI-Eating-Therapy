import type { CSSProperties } from "react";
import type { Locale } from "@/content/locale";
import { UI } from "@/content/ui";
import { MealoMark } from "../ui/Logo";
import { PillLink } from "../ui/PillLink";
import { SHOT } from "@/content/shots";
import { ShotImg } from "./kit";
import { CheckIcon } from "../ui/icons";
import { CaregiverWebPreview } from "./CaregiverWebSection.preview";
import styles from "./CaregiverWebSection.module.css";

type LinkRef = { label: string; href: string };

/** 폰 안에 보여 줄 앱 화면 */
export type CaregiverView = "today" | "meal" | "report";

export type CaregiverWebContent = {
  eyebrow: string;
  /** H2, two lines */
  title: [string, string];
  primary: LinkRef;
  secondary: LinkRef;
  /** tabs above the phone (2–3); they rotate until one is clicked */
  tabs: Array<{ view: CaregiverView; label: string; caption: string }>;
  left: { title: [string, string]; copy: string };
  right: { title: [string, string]; copy: string; cta: LinkRef };
  /** drifting rows built from the app's one-line summary sentences */
  marquee: { title: [string, string]; sentences: string[]; cta: LinkRef };
  privacy: { title: [string, string]; badge: string; cta: LinkRef };
  /** 가상 데이터 notice under the tiles */
  demoNote: string;
  /** small line above the phone; set where the preview needs explaining (the app UI is Korean) */
  previewNote?: string;
};

/** x offset (px), drift duration (s), delay (s) per row, as measured on the reference */
const ROW_MOTION: Array<[number, number, number]> = [
  [-75, 28, 0],
  [-40, 36, -12],
  [-95, 24, -5],
  [-50, 40, -20],
  [-215, 30, -8],
  [-85, 34, -16],
  [-55, 22, -3],
  [-200, 38, -25],
  [-65, 26, -10],
  [-70, 32, -14],
];

function SentenceRows({ sentences }: { sentences: string[] }) {
  const n = sentences.length;
  if (n === 0) return null;
  return (
    <div className={styles.rows} aria-hidden="true">
      {ROW_MOTION.map(([x, dur, delay], r) => {
        const style = { "--x": `${x}px`, "--dur": `${dur}s`, "--delay": `${delay}s` } as CSSProperties;
        const chipAt = 1 + ((r * 2) % 4);
        return (
          <div key={r} className={styles.row} style={style}>
            {Array.from({ length: 7 }, (_, i) => {
              const text = sentences[(r * 2 + i) % n];
              return (
                <span key={i} className={i === chipAt ? styles.markerChip : undefined}>
                  {text}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function Lines({ lines }: { lines: [string, string] }) {
  return (
    <>
      {lines[0]}
      <br />
      {lines[1]}
    </>
  );
}

/** 보호자 웹: 같은 데이터 계층으로 그린 실제 앱 화면을 폰 자리에 보여 준다. */
export function CaregiverWebSection({ content, locale = "ko" }: { content: CaregiverWebContent; locale?: Locale }) {
  const { left, right, marquee, privacy } = content;
  return (
    <section id="caregiver" className={styles.section} aria-labelledby="caregiver-title">
      <div className={styles.hero}>
        <div className={styles.heroBg} />
        <div className={styles.figure} aria-hidden="true">
          <ShotImg shot={SHOT.heroLeft} className={styles.figureArt} />
        </div>
        <div className={styles.heroFade} />
        <p className={styles.eyebrow} data-reveal>
          <MealoMark size={16} mono="currentColor" />
          <span>{content.eyebrow}</span>
        </p>
        <h2 id="caregiver-title" className={styles.heroTitle} data-reveal data-reveal-delay="80">
          <span>{content.title[0]}</span>
          <span>{content.title[1]}</span>
        </h2>
        <div className={styles.heroButtons} data-reveal data-reveal-delay="160">
          <PillLink href={content.primary.href} bg="var(--t-cg-pill-bg, #fff)" fg="var(--t-cg-pill-fg, #000)">
            {content.primary.label}
          </PillLink>
          <PillLink href={content.secondary.href} glass>
            {content.secondary.label}
          </PillLink>
        </div>
      </div>

      <div className={styles.tiles}>
        <div className={`${styles.tile} ${styles.wide}`} data-reveal="scale">
          <div className={styles.column} data-reveal data-reveal-delay="120">
            <h3 className={styles.tileTitle}>
              <Lines lines={left.title} />
            </h3>
            <p className={styles.copy}>{left.copy}</p>
          </div>
          <div className={styles.phoneCell}>
            <CaregiverWebPreview tabs={content.tabs} note={content.previewNote} locale={locale} />
          </div>
          <div className={styles.column} data-reveal data-reveal-delay="240">
            <h3 className={styles.tileTitle}>
              <Lines lines={right.title} />
            </h3>
            <p className={styles.copy}>{right.copy}</p>
            <div className={styles.planButtonMobile}>
              <PillLink href={right.cta.href} bg="var(--t-cg-pill2-bg, rgba(0,0,0,0.33))" fg="var(--t-cg-pill2-fg, #fff)">
                {right.cta.label}
              </PillLink>
            </div>
          </div>
          <div className={styles.planButton}>
            <PillLink href={right.cta.href} bg="var(--t-cg-pill2-bg, rgba(0,0,0,0.33))" fg="var(--t-cg-pill2-fg, #fff)">
              {right.cta.label}
            </PillLink>
          </div>
        </div>

        <div className={`${styles.tile} ${styles.markers}`} data-reveal="scale">
          <h3 className={styles.tileTitle}>
            <Lines lines={marquee.title} />
          </h3>
          <p className="mealo-sr">{marquee.sentences.join(", ")}</p>
          <SentenceRows sentences={marquee.sentences} />
          <div className={styles.portrait} aria-hidden="true">
            <ShotImg shot={SHOT.front} className={styles.portraitArt} />
          </div>
          <div className={styles.bottomButton}>
            <PillLink href={marquee.cta.href} bg="var(--t-cg-pill2-bg, rgba(0,0,0,0.33))" fg="var(--t-cg-pill2-fg, #fff)">
              {marquee.cta.label}
            </PillLink>
          </div>
        </div>

        <div className={`${styles.tile} ${styles.cancer}`} data-reveal="scale" data-reveal-delay="120">
          <h3 className={styles.tileTitle}>
            <Lines lines={privacy.title} />
          </h3>
          <div className={styles.body}>
            <span className={styles.halo} aria-hidden="true" />
            <span className={styles.orbit} aria-hidden="true" />
            <ShotImg shot={SHOT.praise} className={styles.bodyArt} />
            <span className={styles.badge}>
              <span className={styles.badgeDot} aria-hidden="true">
                <CheckIcon size={13} />
              </span>
              {privacy.badge}
            </span>
          </div>
          <div className={styles.bottomButton}>
            <PillLink href={privacy.cta.href} bg="var(--t-cg-pill2-bg, rgba(0,0,0,0.33))" fg="var(--t-cg-pill2-fg, #fff)">
              {privacy.cta.label}
            </PillLink>
          </div>
        </div>
      </div>

      <div className={styles.disclaimer} data-reveal="fade">
        <p className={styles.note}>
          <span className={styles.noteBadge}>{UI[locale].caregiver.sample}</span>
          {content.demoNote}
        </p>
      </div>
    </section>
  );
}
