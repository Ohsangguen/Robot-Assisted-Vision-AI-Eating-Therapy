"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Robot, type RobotLook } from "./kit";
import styles from "./AudienceSection.module.css";

export type { RobotLook };

export type FocusCard = {
  /** two display lines */
  title: [string, string];
  href: string;
  tone: "teal" | "brown" | "navy" | "peach" | "maroon";
  /** small real-use photo filling the card (317x414) instead of the robot */
  photo?: string;
  robot?: RobotLook;
  /** chips along the bottom edge */
  items: { name: string; type: string }[];
};

type Props = {
  cards: FocusCard[];
  /** index of the card shown in front on first render */
  initial?: number;
  intervalMs?: number;
};

const OFFSET_CLASS: Record<number, string> = {
  [-2]: styles.oMinus2,
  [-1]: styles.oMinus1,
  0: styles.o0,
  1: styles.o1,
  2: styles.o2,
};

function offsetOf(index: number, active: number, count: number) {
  const raw = (((index - active) % count) + count) % count;
  return raw > count / 2 ? raw - count : raw;
}

/** Stacked "coverflow" of cards; the front card is centered and the rest fan out behind it. */
export function AudienceCoverflow({ cards, initial = 1, intervalMs = 3500 }: Props) {
  const [state, setState] = useState({ active: initial, prev: initial });
  const [paused, setPaused] = useState(false);
  const count = cards.length;

  useEffect(() => {
    if (paused || count < 2) return;
    const id = window.setInterval(() => {
      setState((s) => ({ active: (s.active + 1) % count, prev: s.active }));
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [paused, count, intervalMs]);

  return (
    <div
      className={styles.coverflow}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {cards.map((card, i) => {
        const offset = offsetOf(i, state.active, count);
        const prevOffset = offsetOf(i, state.prev, count);
        // A card jumping from one off-tile side to the other must not sweep across the front.
        const jumps = Math.abs(offset) === 2 && Math.abs(prevOffset) === 2 && offset !== prevOffset;
        const front = offset === 0;
        return (
          <Link
            key={card.title.join(" ")}
            href={card.href}
            className={cn(styles.focusCard, OFFSET_CLASS[offset], jumps && styles.focusCardStatic)}
            data-front={front || undefined}
            aria-hidden={!front}
            tabIndex={front ? 0 : -1}
          >
            <span className={styles.focusBg} data-tone={card.tone} data-photo={card.photo ? "" : undefined}>
              {card.photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.photo} alt="" loading="lazy" />
              ) : (
                <Robot look={card.robot} className={styles.focusRobot} />
              )}
            </span>
            <h4 className={styles.focusTitle}>
              {card.title[0]}
              <br />
              {card.title[1]}
            </h4>
            <div className={styles.ingredients}>
              {card.items.map((item) => (
                <span key={item.name} className={styles.ingredient}>
                  <span className={styles.thumb} />
                  <span>
                    <span className={styles.ingredientName}>{item.name}</span>
                    <span className={styles.ingredientType}>{item.type}</span>
                  </span>
                </span>
              ))}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
