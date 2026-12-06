"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { SHOT } from "@/content/shots";
import { ShotImg } from "./kit";
import styles from "./StepsBillboard.module.css";

export type HowStep = {
  label: string;
  /** read out after the label; not shown */
  body: string;
  icon: "robot" | "spoon" | "chart";
};

const SIZES = [styles.pill1, styles.pill2, styles.pill3];

function StepIcon({ icon }: { icon: HowStep["icon"] }) {
  if (icon === "robot") return <ShotImg shot={SHOT.front} className={styles.iconRobot} />;
  if (icon === "spoon") {
    return (
      <svg viewBox="0 0 48 48" className={styles.icon} aria-hidden="true">
        <ellipse cx="31" cy="15" rx="9" ry="11" transform="rotate(38 31 15)" style={{ fill: "var(--t-how-icon-accent, var(--mealo-trt-gold))" }} />
        <path d="M24 24 L9 41" style={{ stroke: "var(--t-how-icon-accent, var(--mealo-trt-gold))" }} strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className={styles.icon} aria-hidden="true">
      <rect x="6" y="24" width="8" height="16" rx="4" style={{ fill: "var(--t-how-icon, #fff)" }} opacity="0.5" />
      <rect x="20" y="15" width="8" height="25" rx="4" style={{ fill: "var(--t-how-icon, #fff)" }} opacity="0.75" />
      <rect x="34" y="7" width="8" height="33" rx="4" style={{ fill: "var(--t-how-icon-accent, var(--mealo-trt-gold))" }} />
    </svg>
  );
}

/**
 * Scroll-linked rows at the top of the billboard card.
 * Progress 0→1 while the card scrolls through the lower 70% of the viewport: translateY −80→0, opacity .6→1.
 */
export function StepsBillboard({ steps }: { steps: HowStep[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const p = Math.min(1, Math.max(0, (vh - rect.top) / (vh * 0.7)));
      el.style.transform = `translateY(${(-80 * (1 - p)).toFixed(2)}px)`;
      el.style.opacity = (0.6 + 0.4 * p).toFixed(3);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className={styles.group}>
      <div className={styles.scale}>
        <ol className={styles.pills}>
          {steps.slice(0, 3).map((step, i) => (
            <li key={step.label} className={cn(styles.pill, SIZES[i])}>
              <h3 className={styles.label}>{step.label}</h3>
              <p className="mealo-sr">{step.body}</p>
              <span className={styles.iconSlot}>
                <StepIcon icon={step.icon} />
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
