"use client";

import { useCallback, useEffect, useState } from "react";
import type { Locale } from "@/content/locale";
import { cn } from "@/lib/utils";
import { BoxArtView, QuickViewModal, type BoxItem } from "./QuickViewModal";
import styles from "./ComponentCards.module.css";

type Props = {
  items: BoxItem[];
  /** appended to each card's accessible name, e.g. "자세히 보기" */
  openLabel: string;
  locale?: Locale;
};

/** Cards (buttons) that open the quick-view modal. Rendered inside an HScroll list. */
export function ComponentCards({ items, openLabel, locale = "ko" }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const close = useCallback(() => setClosing(true), []);
  const open = items.find((item) => item.id === openId);

  // keep the dialog mounted while its exit transition plays
  useEffect(() => {
    if (!closing) return;
    const t = window.setTimeout(() => {
      setOpenId(null);
      setClosing(false);
    }, 250);
    return () => window.clearTimeout(t);
  }, [closing]);

  return (
    <>
      {items.map((item, i) => (
        <div key={item.id} role="listitem" className={styles.item} data-reveal data-reveal-delay={i * 60}>
          <button
            type="button"
            className={styles.card}
            onClick={() => setOpenId(item.id)}
            aria-haspopup="dialog"
            aria-label={`${item.name} ${openLabel}`}
          >
            <span className={styles.chips}>
              {item.chips.map((chip) => (
                <span key={chip.label} className={cn(styles.chip, chip.accent && styles.chipNew)}>
                  {chip.label}
                </span>
              ))}
            </span>
            <span className={styles.rule} />
            <span className={styles.title}>{item.name}</span>
            <span className={styles.sub}>{item.sub}</span>
            <span className={styles.price}>{item.hint}</span>
            <span className={styles.image} aria-hidden="true">
              <BoxArtView art={item.art} className={styles.imageArt} />
            </span>
          </button>
        </div>
      ))}
      {open ? <QuickViewModal item={open} closing={closing} onClose={close} locale={locale} /> : null}
    </>
  );
}
