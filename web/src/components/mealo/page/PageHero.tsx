import type { ReactNode } from "react";
import { PillLink } from "../ui/PillLink";
import b from "./blocks.module.css";

export type HeroAction = { label: string; href: string; primary?: boolean };

type PageHeroProps = {
  tone?: "cream" | "brown";
  eyebrow: string;
  /** first line dark, optional accent-coloured second line */
  title: string;
  accent?: string;
  lede: string;
  actions?: HeroAction[];
  /** art below the text, flush with the hero's bottom edge */
  children?: ReactNode;
};

/** Centered page hero in the landing's type scale: cream (continues the nav) or the dark brown world. */
export function PageHero({ tone = "cream", eyebrow, title, accent, lede, actions, children }: PageHeroProps) {
  const dark = tone === "brown";
  return (
    <section className={b.hero} data-tone={tone} data-solo={children ? undefined : ""} aria-labelledby="page-title">
      <p className={b.heroChip} data-reveal>
        {eyebrow}
      </p>
      <h1 id="page-title" className={b.heroTitle} data-reveal data-reveal-delay="60">
        {title}
        {accent ? (
          <>
            {"\n"}
            <em>{accent}</em>
          </>
        ) : null}
      </h1>
      <p className={b.heroLede} data-reveal data-reveal-delay="120">
        {lede}
      </p>
      {actions?.length ? (
        <div className={b.heroActions} data-reveal data-reveal-delay="180">
          {actions.map((action) =>
            action.primary ? (
              <PillLink key={action.href} href={action.href} bg={dark ? "var(--t-page-pill-bg, var(--mealo-wl-accent))" : "var(--t-pill-solid-bg, #000)"} fg={dark ? "var(--t-page-pill-fg, var(--mealo-wl-accent-ink))" : "#fff"}>
                {action.label}
              </PillLink>
            ) : (
              <PillLink key={action.href} href={action.href} glass={dark} bg={dark ? undefined : "#fff"} fg={dark ? undefined : "#000"}>
                {action.label}
              </PillLink>
            ),
          )}
        </div>
      ) : null}
      {children ? (
        <div className={b.heroMedia} data-reveal="scale" data-reveal-delay="120">
          {children}
        </div>
      ) : null}
    </section>
  );
}
