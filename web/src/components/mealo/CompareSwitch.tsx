"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/content/locale";
import type { SiteTheme } from "./PageShell";
import s from "./CompareSwitch.module.css";

const KEY = "mealo-compare-scroll";
const OPTIONS: SiteTheme[] = ["classic", "blue"];
const LABELS: Record<Locale, { group: string; blue: string; classic: string }> = {
  ko: { group: "색상 버전 비교", blue: "파랑", classic: "클래식" },
  en: { group: "Compare colour versions", blue: "Blue", classic: "Classic" },
};

/** Classic is the main version: "/intellectual-disability" <-> "/blue/intellectual-disability", "/en" <-> "/en/blue". */
export function themePath(pathname: string, target: SiteTheme): string {
  const en = pathname === "/en" || pathname.startsWith("/en/");
  const rest = (en ? pathname.slice(3) : pathname).replace(/^\/blue(?=\/|$)/, "");
  const path = (en ? "/en" : "") + (target === "blue" ? "/blue" : "") + (rest === "/" ? "" : rest);
  return path || "/";
}

/** Fixed pill on the landing pages that opens the same page in the other colour version at the same scroll position. */
export function CompareSwitch({ theme, locale }: { theme: SiteTheme; locale: Locale }) {
  const pathname = usePathname();
  const labels = LABELS[locale];

  useEffect(() => {
    const saved = sessionStorage.getItem(KEY);
    if (saved === null) return;
    sessionStorage.removeItem(KEY);
    const y = Number(saved);
    const restore = () => window.scrollTo({ top: y, behavior: "instant" });
    restore();
    const frame = requestAnimationFrame(restore);
    const timer = window.setTimeout(restore, 250);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className={s.switch} role="group" aria-label={labels.group} data-compare-switch="">
      {OPTIONS.map((option) =>
        option === theme ? (
          <span key={option} className={s.current} aria-current="true">
            {labels[option]}
          </span>
        ) : (
          <Link
            key={option}
            href={themePath(pathname, option)}
            scroll={false}
            className={s.item}
            onClick={() => sessionStorage.setItem(KEY, String(window.scrollY))}
          >
            {labels[option]}
          </Link>
        ),
      )}
    </div>
  );
}
