"use client";

import { useEffect, useRef, type CSSProperties } from "react";

type Props = {
  src: string;
  poster: string;
  className?: string;
  style?: CSSProperties;
  /** set only when the footage carries meaning; otherwise the video is decorative */
  label?: string;
};

/** Muted looping clip that only plays while on screen and stays on its poster for reduced-motion users. */
export function LoopVideo({ src, poster, className, style, label }: Props) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.pause();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) el.play().catch(() => undefined);
          else el.pause();
        }
      },
      { threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className={className}
      style={style}
      src={src}
      poster={poster}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      tabIndex={-1}
      aria-hidden={label ? undefined : true}
      aria-label={label}
    />
  );
}
