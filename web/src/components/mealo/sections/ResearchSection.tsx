import type { CSSProperties } from "react";
import { HScroll } from "../ui/HScroll";
import styles from "./ResearchSection.module.css";

export type TrustVisual =
  /** cut-out portrait with a transparent background */
  | { kind: "portrait"; src: string; alt: string }
  /** small real-use photo, cropped to the left part of the card */
  | { kind: "scene"; src: string; alt: string }
  /** logo on a white tile */
  | { kind: "logo"; src: string; alt: string }
  | { kind: "badge"; icon: "check" | "award" };

export type TrustCard = {
  visual: TrustVisual;
  role: string;
  points: string[];
  name: string;
  bio: string;
};

export type ResearchContent = {
  /** H2: accent-coloured first line, then the dark line */
  title: [string, string];
  lede: string;
  cards: TrustCard[];
  ariaLabel: string;
};

function BadgeIcon({ icon }: { icon: "check" | "award" }) {
  const common = { width: 52, height: 52, viewBox: "0 0 48 48", fill: "none", stroke: "currentColor", strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  if (icon === "award") {
    return (
      <svg {...common} aria-hidden="true">
        <circle cx="24" cy="19" r="11" />
        <path d="M17 28.500 14 43l10-5 10 5-3-14.500" />
        <path d="M24 13.500l1.800 3.600 4 .600-2.900 2.800.700 4-3.600-1.900-3.600 1.900.700-4-2.900-2.800 4-.600z" />
      </svg>
    );
  }
  return (
    <svg {...common} aria-hidden="true">
      <path d="M24 5l15 6v11c0 9.500-6.200 17.600-15 21-8.800-3.400-15-11.500-15-21V11z" />
      <path d="M17 24l5 5 9-10" />
    </svg>
  );
}

function Visual({ visual }: { visual: TrustVisual }) {
  if (visual.kind === "badge") {
    return (
      <span className={styles.badge}>
        <BadgeIcon icon={visual.icon} />
      </span>
    );
  }
  if (visual.kind === "logo") {
    return (
      <span className={styles.logoTile}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={visual.src} alt={visual.alt} loading="lazy" />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={visual.src} alt={visual.alt} loading="lazy" className={styles.photo} data-kind={visual.kind} />;
}

/** Short trust strip in the reference's people-card format. */
export function ResearchSection({ content }: { content: ResearchContent }) {
  return (
    <section id="research" className={styles.section} style={{ "--cards": content.cards.length } as CSSProperties} aria-labelledby="research-title">
      <div className={styles.intro}>
        <h2 id="research-title" className={styles.title} data-reveal>
          <span className={styles.titleAccent}>{content.title[0]}</span>
          {content.title[1]}
        </h2>
        <p className={styles.lede} data-reveal data-reveal-delay="80">
          {content.lede}
        </p>
      </div>

      <HScroll gap={20} padStart="var(--trust-pad)" padEnd="var(--trust-pad)" className={styles.track} ariaLabel={content.ariaLabel}>
        {content.cards.map((card, i) => (
          <div key={card.name} role="listitem" data-reveal data-reveal-delay={i * 60}>
            <article className={`${styles.card} mealo-lift`}>
              <div className={styles.hero}>
                <Visual visual={card.visual} />
                <div className={styles.meta}>
                  <p className={styles.role}>{card.role}</p>
                  <ul className={styles.specialties}>
                    {card.points.map((point) => (
                      <li key={point} className={styles.specialty}>
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <h3 className={styles.name}>{card.name}</h3>
              <p className={styles.bio}>{card.bio}</p>
            </article>
          </div>
        ))}
      </HScroll>
    </section>
  );
}
