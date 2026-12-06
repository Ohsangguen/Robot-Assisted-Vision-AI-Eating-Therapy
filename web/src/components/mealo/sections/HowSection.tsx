import type { Locale } from "@/content/locale";
import { cn } from "@/lib/utils";
import { HScroll } from "../ui/HScroll";
import { ComponentCards } from "./ComponentCards";
import { PillLink, Robot, SmartLink, type LinkRef, type RobotLook } from "./kit";
import type { BoxItem } from "./QuickViewModal";
import { StepsBillboard, type HowStep } from "./StepsBillboard";
import styles from "./HowSection.module.css";

export type HowContent = {
  titleLead: string;
  titleAccent: string;
  pills: [LinkRef, LinkRef];
  heroLook: RobotLook;
  subheadLead: string;
  subheadAccent: string;
  /** appended to each card's accessible name */
  openLabel: string;
  items: BoxItem[];
  cardsNote: string;
  /** exactly three */
  steps: HowStep[];
  billboard: { look: RobotLook; title: string; text: string; cta: LinkRef };
  legal: string[];
};

export function HowSection({ content, locale = "ko" }: { content: HowContent; locale?: Locale }) {
  const { billboard } = content;
  return (
    <section id="how" className={cn("mealo-section-card", styles.section)} aria-labelledby="how-title">
      <div className={styles.panel}>
        <div className={styles.heroArt} aria-hidden="true">
          <Robot look={content.heroLook} className={styles.heroImg} />
        </div>

        <div className={styles.container}>
          <h2 id="how-title" className={styles.headline} data-reveal>
            {content.titleLead}
            <br />
            <span className={styles.gold}>{content.titleAccent}</span>
          </h2>
          <div className={styles.heroActions} data-reveal data-reveal-delay="100">
            <PillLink link={content.pills[0]} bg="var(--t-how-pill-bg, var(--mealo-trt-navy))" fg="var(--t-how-pill-fg, var(--mealo-trt-gold))" className={styles.pill} />
            <PillLink link={content.pills[1]} glass className={styles.pill} />
          </div>

          <h3 className={styles.subhead} data-reveal>
            {content.subheadLead} <span className={styles.gold2}>{content.subheadAccent}</span>
          </h3>
        </div>

        <HScroll gap={9} className={styles.track} ariaLabel={`${content.subheadLead} ${content.subheadAccent}`}>
          <ComponentCards items={content.items} openLabel={content.openLabel} locale={locale} />
        </HScroll>

        <p className={cn("mealo-disclaimer", styles.disclaimer)} data-reveal="fade">
          {content.cardsNote}
        </p>
      </div>

      <div className={styles.band}>
        <div className={styles.container}>
          <div className={styles.billboard} data-reveal="scale">
            <StepsBillboard steps={content.steps} />
            <div className={styles.runner} aria-hidden="true">
              <span className={styles.runnerGlow} />
              <Robot look={billboard.look} className={styles.runnerImg} />
            </div>
            <div className={styles.copy} data-reveal data-reveal-delay="150">
              <div>
                <h3 className={styles.copyTitle}>{billboard.title}</h3>
                <p className={styles.copyText}>{billboard.text}</p>
              </div>
              <SmartLink href={billboard.cta.href} className={styles.qualify}>
                {billboard.cta.label}
              </SmartLink>
            </div>
          </div>

          <div className={styles.legal} data-reveal="fade">
            {content.legal.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
