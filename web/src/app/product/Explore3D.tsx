"use client";

import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/content/locale";
import { SHOT } from "@/content/shots";
import s from "./explore.module.css";

type Props = { locale: Locale; frameTitle: string; posterAlt: string; loading: string };

/**
 * The confirmed model in a self-contained viewer page (public/vendor/mealo-mockup, built by scripts/render/build-pages.mjs).
 * The iframe is created only when the block comes near the viewport; until it has loaded, a still render stands in.
 * Wheel zoom is off inside the viewer, so scrolling over the block scrolls the page.
 */
export function Explore3D({ locale, frameTitle, posterAlt, loading }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className={s.stage} data-ready={ready ? "" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={SHOT.hero.src} width={SHOT.hero.w} height={SHOT.hero.h} alt={posterAlt} loading="lazy" decoding="async" className={s.poster} />
      {near ? (
        <iframe
          src={`/vendor/mealo-mockup/index.html${locale === "en" ? "?lang=en" : ""}`}
          title={frameTitle}
          className={s.frame}
          loading="lazy"
          onLoad={() => setReady(true)}
        />
      ) : null}
      {near && !ready ? (
        <span className={s.loading} role="status">
          {loading}
        </span>
      ) : null}
    </div>
  );
}
