"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LOCALES, switchLocalePath, type Locale } from "@/content/locale";
import { UI } from "@/content/ui";
import s from "./LangSwitch.module.css";

type Props = { locale: Locale; tone?: "light" | "dark"; className?: string; onNavigate?: () => void };

/** Quiet text-only "KO | EN" switch that opens the same page in the other language. */
export function LangSwitch({ locale, tone = "light", className, onNavigate }: Props) {
  const pathname = usePathname();
  const ui = UI[locale].lang;
  return (
    <div className={cn(s.switch, className)} data-tone={tone} data-lang-switch="" role="group" aria-label={ui.label}>
      {LOCALES.map((code) =>
        code === locale ? (
          <span key={code} className={cn(s.item, s.current)} aria-current="true" title={ui.names[code]}>
            {code.toUpperCase()}
          </span>
        ) : (
          <Link
            key={code}
            href={switchLocalePath(pathname, code)}
            className={s.item}
            hrefLang={code}
            lang={code}
            aria-label={ui.names[code]}
            title={ui.names[code]}
            onClick={onNavigate}
          >
            {code.toUpperCase()}
          </Link>
        ),
      )}
    </div>
  );
}
