"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type Props = { src: string; alt?: string; className?: string; fallback: ReactNode };

/** A cut-out photo for a hero category tile; renders `fallback` when the file is missing or fails to load. */
export function HeroCatPhoto({ src, alt = "", className, fallback }: Props) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);

  // an error that fired before hydration never reaches onError
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const el = ref.current;
      if (el && el.complete && el.naturalWidth === 0) setFailed(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  if (failed) return <>{fallback}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src} alt={alt} className={className} decoding="async" onError={() => setFailed(true)} />;
}
