import Link from "next/link";
import { HScroll } from "../ui/HScroll";
import { PillLink } from "../ui/PillLink";
import type { Shot } from "@/content/shots";
import { CheckCircleIcon } from "../ui/icons";
import { AudienceCoverflow, type FocusCard, type RobotLook } from "./AudienceCoverflow";
import { Robot, ShotImg } from "./kit";
import styles from "./AudienceSection.module.css";

type LinkRef = { label: string; href: string };

export type AudienceCard = {
  /** DOM id used as a nav anchor (aged / rehab / children / disability on the main landing) */
  id?: string;
  name: string;
  line: string;
  tag: string;
  href: string;
  robot: RobotLook;
  /** illustrative scene (stock photograph + rendered Mealo) shown instead of the robot; `position` = CSS object-position */
  photo?: { shot: Shot; alt: string; position?: string };
};

export type AudienceContent = {
  chips: string[];
  /** H2: white line, then lime line (keep each to about six characters) */
  title: [string, string];
  primary: LinkRef;
  secondary: LinkRef;
  /** two scenes of real use shown as overlapping prints in the section hero; the robot drawing when omitted */
  heroShots?: [Shot, Shot];
  cardsTitle: string;
  cards: AudienceCard[];
  note: string;
  /** says that the card images are illustrative composites, not photographs of a real deployment */
  imageNote?: string;
  focus: { title: [string, string]; cta: LinkRef; cards: FocusCard[]; caption: string };
  quality: {
    title: string;
    cta: LinkRef;
    /** two short stamp lines */
    stamp: [string, string];
    photo: { src: string; alt: string };
    robot: RobotLook;
  };
};

function Stamp({ lines }: { lines: [string, string] }) {
  return (
    <div className={styles.stamp}>
      <span className={styles.stampStars} aria-hidden="true">
        <span>★</span>
        <span>★</span>
        <span>★</span>
        <span>★</span>
      </span>
      <span>{lines[0]}</span>
      <span>{lines[1]}</span>
      <span className={`${styles.stampStars} ${styles.stampStarsBottom}`} aria-hidden="true">
        <span>★</span>
        <span>★</span>
        <span>★</span>
      </span>
    </div>
  );
}

export function AudienceSection({ content }: { content: AudienceContent }) {
  const { focus, quality } = content;
  return (
    <section id="audience" className={styles.section} aria-labelledby="audience-title">
      <div className={styles.heroImage} aria-hidden="true">
        {content.heroShots ? (
          <div className={styles.heroShots}>
            <ShotImg shot={content.heroShots[0]} className={styles.heroShotA} />
            <ShotImg shot={content.heroShots[1]} className={styles.heroShotB} />
          </div>
        ) : (
          <Robot look={{ eyes: "happy", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"] }} className={styles.heroRobot} />
        )}
      </div>

      <div className={styles.inner}>
        <div className={styles.hero}>
          <div className={styles.chips} data-reveal>
            {content.chips.map((chip) => (
              <span key={chip} className={styles.chip}>
                {chip}
              </span>
            ))}
          </div>
          <div className={styles.headRow}>
            <h2 id="audience-title" className={styles.heroTitle} data-reveal data-reveal-delay="80">
              {content.title[0]}
              <span>{content.title[1]}</span>
            </h2>
            <div className={styles.heroButtons} data-reveal data-reveal-delay="160">
              <PillLink href={content.primary.href} bg="var(--t-aud-pill-bg, var(--mealo-lime))" fg="var(--t-aud-pill-fg, var(--mealo-pep-brown))">
                {content.primary.label}
              </PillLink>
              <PillLink href={content.secondary.href} glass bg="var(--t-aud-glass-bg, rgba(255,255,255,0.15))">
                {content.secondary.label}
              </PillLink>
            </div>
          </div>
          <h3 className={styles.newTitle} data-reveal>
            {content.cardsTitle}
          </h3>
        </div>
      </div>

      <div className={styles.cards}>
        <HScroll
          gap={12}
          padStart="max(32px, calc((100% - 1040px) / 2))"
          padEnd="max(32px, calc((100% - 1040px) / 2))"
          ariaLabel={content.cardsTitle}
          className={styles.track}
        >
          {content.cards.map((card, i) => (
            <div key={card.name} id={card.id} role="listitem" className={styles.cardItem} data-reveal data-reveal-delay={i * 60}>
              <Link href={card.href} className={`${styles.card} mealo-lift`}>
                {card.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={card.photo.shot.src}
                    width={card.photo.shot.w}
                    height={card.photo.shot.h}
                    alt={card.photo.alt}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    data-shot="photo"
                    className={styles.cardArt}
                    style={card.photo.position ? { objectPosition: card.photo.position } : undefined}
                  />
                ) : (
                  <Robot look={card.robot} className={styles.cardArt} />
                )}
                <h4 className={styles.cardName}>{card.name}</h4>
                <p className={styles.cardPrice}>{card.line}</p>
                <p className={styles.cardType}>{card.tag}</p>
              </Link>
            </div>
          ))}
        </HScroll>
      </div>

      <div className={styles.disclaimer} data-reveal="fade">
        <p className={styles.note}>{content.note}</p>
        {content.imageNote ? <p className={`${styles.note} ${styles.imageNote}`}>{content.imageNote}</p> : null}
      </div>

      <div className={styles.tiles}>
        <div className={`${styles.tile} ${styles.focusTile}`} data-reveal="scale">
          <h3 className={styles.tileTitle}>
            {focus.title[0]}
            <br />
            {focus.title[1]}
          </h3>
          <div className={styles.tileButton}>
            <PillLink href={focus.cta.href} bg="var(--t-aud-tile-pill-bg, var(--mealo-pep-brown))" fg="var(--t-aud-tile-pill-fg, var(--mealo-lime))">
              {focus.cta.label}
            </PillLink>
          </div>
          <AudienceCoverflow cards={focus.cards} initial={1} />
          <p className={styles.caption} data-reveal="fade">
            {focus.caption}
          </p>
        </div>

        <div className={`${styles.tile} ${styles.qualityTile}`} data-reveal="scale" data-reveal-delay="120">
          <div className={styles.qualityArt}>
            <span className={styles.glowDisc} aria-hidden="true" />
            <Robot look={quality.robot} className={styles.vial} />
            <div className={styles.ring}>
              <div className={styles.ringPhoto}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={quality.photo.src} alt={quality.photo.alt} loading="lazy" />
              </div>
              <CheckCircleIcon className={styles.check} style={{ color: "var(--t-aud-check, #553B2D)" }} />
            </div>
            <Stamp lines={quality.stamp} />
          </div>
          <h3 className={`${styles.tileTitle} ${styles.qualityTitle}`}>{quality.title}</h3>
          <div className={styles.tileButton}>
            <PillLink href={quality.cta.href} bg="var(--t-aud-tile-pill-bg, var(--mealo-pep-brown))" fg="var(--t-aud-tile-pill-fg, var(--mealo-lime))">
              {quality.cta.label}
            </PillLink>
          </div>
        </div>
      </div>
    </section>
  );
}
