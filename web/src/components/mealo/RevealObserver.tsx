"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Reveals every `[data-reveal]` element once it enters the viewport by adding `.is-revealed`.
 * Elements can stagger with `data-reveal-delay="120"` (ms).
 * Uses viewport rect checks (rAF-throttled on scroll/resize) rather than IntersectionObserver,
 * because several reveal targets sit inside horizontal scroll tracks whose clipping makes
 * IntersectionObserver report them as non-intersecting. Renders nothing; mounted once in PageShell
 * and re-scans when the route changes.
 */
export function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".mealo");
    if (!root) return;
    let pending = new Set(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (pending.size === 0) return;

    let frame = 0;
    const check = () => {
      frame = 0;
      const limit = window.innerHeight * 0.92;
      const next = new Set<HTMLElement>();
      for (const el of pending) {
        const r = el.getBoundingClientRect();
        // r.height === 0 → display:none variant (e.g. mobile-only markup); leave it pending
        if (r.height > 0 && r.top < limit && r.bottom > 0) {
          const delay = el.dataset.revealDelay;
          if (delay) el.style.setProperty("--reveal-delay", `${delay}ms`);
          el.classList.add("is-revealed");
        } else {
          next.add(el);
        }
      }
      pending = next;
      if (pending.size === 0) stop();
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(check);
    };
    const stop = () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      root.removeEventListener("scroll", schedule, true);
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    // horizontal tracks scroll independently
    root.addEventListener("scroll", schedule, { passive: true, capture: true });
    check();
    // fonts/images can shift layout shortly after hydration
    const t = window.setTimeout(schedule, 600);
    return () => {
      stop();
      window.clearTimeout(t);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [pathname]);
  return null;
}
