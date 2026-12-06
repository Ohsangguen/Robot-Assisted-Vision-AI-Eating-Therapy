"use client";

import { useId, useState } from "react";
import type { Locale } from "@/content/locale";
import { UI } from "@/content/ui";
import { cn } from "@/lib/utils";
import { CarouselChevronIcon } from "../ui/icons";
import styles from "./FactCarousel.module.css";

export type FactSlide = {
  /** one sourced fact, written as a sentence */
  text: string;
  source: string;
  note?: string;
};

function BarsIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M4 13.500a1.500 1.500 0 0 1 3 0V19a1.500 1.500 0 0 1-3 0v-5.500zm6.500-7a1.500 1.500 0 0 1 3 0V19a1.500 1.500 0 0 1-3 0V6.500zM17 10a1.500 1.500 0 0 1 3 0v9a1.500 1.500 0 0 1-3 0v-9z" />
    </svg>
  );
}

/** Sourced field facts in the slider layout (prev/next loop, dots, 300ms slide). */
export function FactCarousel({ label, slides, locale = "ko" }: { label: string; slides: FactSlide[]; locale?: Locale }) {
  const ui = UI[locale].carousel;
  const [index, setIndex] = useState(0);
  const id = useId();
  const count = slides.length;
  const go = (next: number) => setIndex(((next % count) + count) % count);

  return (
    <div className={styles.frame} role="region" aria-roledescription="carousel" aria-label={label} data-reveal="scale">
      <p className={styles.stars}>
        <BarsIcon />
        <span>{label}</span>
      </p>

      <div className={styles.viewport}>
        <div className={styles.trackWrap} style={{ transform: `translateX(-${index * 100}%)` }} aria-live="polite">
          {slides.map((slide, i) => (
            <figure
              key={slide.text}
              id={`${id}-slide-${i}`}
              className={styles.slide}
              aria-hidden={i !== index}
              aria-roledescription="slide"
              aria-label={ui.slideOf(i + 1, count)}
            >
              <blockquote className={styles.quote}>{slide.text}</blockquote>
              <figcaption className={styles.author}>
                <span className={styles.avatar} aria-hidden="true">
                  <BarsIcon size={18} />
                </span>
                <span>
                  <span className={styles.name}>{slide.source}</span>
                  {slide.note ? <span className={styles.product}>{slide.note}</span> : null}
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>

      <button type="button" className={cn(styles.arrow, styles.arrowPrev)} onClick={() => go(index - 1)} aria-label={ui.prev}>
        <CarouselChevronIcon />
      </button>
      <button type="button" className={cn(styles.arrow, styles.arrowNext)} onClick={() => go(index + 1)} aria-label={ui.next}>
        <CarouselChevronIcon />
      </button>

      <div className={styles.dots} role="tablist" aria-label={label}>
        {slides.map((slide, i) => (
          <button
            key={slide.text}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-controls={`${id}-slide-${i}`}
            aria-label={ui.goTo(i + 1)}
            className={cn(styles.dot, i === index && styles.dotActive)}
            onClick={() => go(i)}
          />
        ))}
      </div>
    </div>
  );
}
