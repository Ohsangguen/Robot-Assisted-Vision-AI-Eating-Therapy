import type { ReactNode } from "react";
import type { Locale } from "@/content/locale";
import { GlobalNav } from "./GlobalNav";
import { PromoBanner, type PromoContent } from "./PromoBanner";
import { RevealObserver } from "./RevealObserver";
import { SiteFooter } from "./SiteFooter";
import "./theme-blue.css";
import "./theme-blue-sections.css";

export type { PromoContent };

/**
 * Colour version of the site. "classic" is the main look (the fallback values written in each module CSS file) and the default;
 * "blue" is the KAIST-blue-anchored palette in theme-blue.css, applied through `data-theme` on the root and kept at /blue for comparing.
 */
export type SiteTheme = "blue" | "classic";

type PageShellProps = { children: ReactNode; promo?: PromoContent; locale?: Locale; theme?: SiteTheme };

/** Shell shared by every marketing page: promo strip, sticky nav, main, footer, scroll reveal. */
export function PageShell({ children, promo, locale = "ko", theme = "classic" }: PageShellProps) {
  return (
    <div className="mealo" lang={locale} data-theme={theme}>
      {promo ? <PromoBanner content={promo} /> : null}
      <GlobalNav locale={locale} />
      <main>{children}</main>
      <SiteFooter locale={locale} />
      <RevealObserver />
    </div>
  );
}
