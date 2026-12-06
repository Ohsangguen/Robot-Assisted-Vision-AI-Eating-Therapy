"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { PillLink, Robot, type LinkRef, type RobotLook } from "./kit";
import styles from "./ReadSection.module.css";

export type ReadStat = {
  title: string;
  text: string;
  cta: LinkRef;
  /** digits that roll up from 0, e.g. "98" */
  rolled: string;
  /** shown as-is after the rolling digits, e.g. "~99" */
  rest?: string;
  unit: string;
  label: string;
  look: RobotLook;
  /** award shown under the number */
  award?: { kicker: string; title: string };
};

const STRIP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/** Number tile: the robot at the bottom and one headline number whose leading digits roll up when scrolled into view. */
export function ReadScaleTile({ stat }: { stat: ReadStat }) {
  const tileRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const el = tileRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        setActive(true);
        io.disconnect();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={tileRef} className={cn(styles.tile, styles.tileScale)} data-reveal>
      <Robot look={stat.look} className={styles.scaleRobot} />

      <div className={styles.tileCopy}>
        <h3 className={styles.tileHeading}>{stat.title}</h3>
        <p className={cn(styles.tileText, styles.tileTextDim)}>{stat.text}</p>
        <div className={styles.tileCta}>
          <PillLink link={stat.cta} bg="var(--rd-pill-bg)" fg="var(--rd-pill-fg)" className={styles.pill} />
        </div>
      </div>

      <div className={styles.odometer}>
        <div className={styles.readout} role="img" aria-label={`${stat.rolled}${stat.rest ?? ""}${stat.unit}`}>
          {Array.from(stat.rolled, (char, i) => {
            const stripStyle: CSSProperties = {
              transform: `translateY(${active ? -Number(char) * 10 : 0}%)`,
              transitionDelay: `${i * 80}ms`,
            };
            return (
              <span key={i} className={styles.digit} aria-hidden="true">
                <span className={styles.strip} style={stripStyle}>
                  {STRIP.map((n) => (
                    <span key={n}>{n}</span>
                  ))}
                </span>
              </span>
            );
          })}
          {stat.rest ? <span aria-hidden="true">{stat.rest}</span> : null}
          <span className={styles.unit} aria-hidden="true">
            {stat.unit}
          </span>
        </div>
        <p className={styles.delta}>
          <span className={styles.deltaDot} aria-hidden="true" />
          <span>{stat.label}</span>
        </p>
        {stat.award ? (
          <p className={styles.award}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <circle cx="12" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="M8.5 14 7 22l5-2.6 5 2.6-1.5-8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              <path d="M12 5.800 13 7.900 15.300 8.200 13.600 9.800 14 12.100 12 11 10 12.100 10.400 9.800 8.700 8.200 11 7.900Z" fill="currentColor" />
            </svg>
            <span className={styles.awardText}>
              <span className={styles.awardKicker}>{stat.award.kicker}</span>
              <span className={styles.awardTitle}>{stat.award.title}</span>
            </span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
