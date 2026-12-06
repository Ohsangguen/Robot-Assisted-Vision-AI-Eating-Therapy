import type { ReactNode } from "react";
import b from "./blocks.module.css";

type BandProps = {
  id?: string;
  tone?: "white" | "cream" | "navy" | "peach";
  title: string;
  lede?: string;
  children: ReactNode;
};

/** One page section: white bands sit on the page, tinted bands are full-width rounded cards. */
export function Band({ id, tone = "white", title, lede, children }: BandProps) {
  const headingId = id ? id + "-title" : undefined;
  return (
    <section id={id} className={b.band} data-tone={tone} aria-labelledby={headingId}>
      <div className={b.bandInner}>
        <header className={b.bandHead}>
          <h2 id={headingId} className={b.bandTitle} data-reveal>
            {title}
          </h2>
          {lede ? (
            <p className={b.bandLede} data-reveal data-reveal-delay="80">
              {lede}
            </p>
          ) : null}
        </header>
        <div className={b.bandBody}>{children}</div>
      </div>
    </section>
  );
}
