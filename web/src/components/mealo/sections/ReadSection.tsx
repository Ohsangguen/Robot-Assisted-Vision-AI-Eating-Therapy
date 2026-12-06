import { cn } from "@/lib/utils";
import { HScroll } from "../ui/HScroll";
import { LoopVideo } from "./LoopVideo";
import { PillLink, Robot, SmartLink, type LinkRef, type RobotLook, type VideoRef } from "./kit";
import { ReadScaleTile, type ReadStat } from "./ReadScaleTile";
import { UsageFilm } from "./film/UsageFilm";
import { usageFilmFiles } from "./film/filmFiles";
import type { ReadFilmContent } from "./film/types";
import styles from "./ReadSection.module.css";

export type ReadCard = {
  href: string;
  title: string;
  /** small line under the title */
  note: string;
  /** what the robot does, in a few words */
  sub: string;
  chip?: string;
  /** what the robot says, shown as a speech bubble beside it */
  bubble?: string;
  look: RobotLook;
};

export type ReadContent = {
  titleLead: string;
  titleAccent: string;
  sceneAccent: string;
  sceneText: string;
  cta: LinkRef;
  sceneLook: RobotLook;
  /** usage film with chapters; when omitted the scene shows `sceneLook` */
  film?: ReadFilmContent;
  /** two short phrases floating beside the robot */
  sceneBubbles: [string, string];
  rowTitle: string;
  cards: ReadCard[];
  cardsNote: string;
  app: { title: string; text: string; cta: LinkRef; video: VideoRef; caption: string };
  stat: ReadStat;
  footnote: string;
};

const TRACK_PAD = "max(32px, calc((100% - var(--mealo-container)) / 2))";
const ACCENT = { bg: "var(--rd-pill-bg)", fg: "var(--rd-pill-fg)" };


export function ReadSection({ content }: { content: ReadContent }) {
  const { app } = content;
  return (
    <section id="read" className={styles.wl} aria-labelledby="read-title">
      <div className={styles.scene}>
        <div className={styles.beam} aria-hidden="true" />
        <h2 id="read-title" className={styles.sceneHeading} data-reveal>
          {content.titleLead}
          <span className={styles.sceneHeadingAccent}>{content.titleAccent}</span>
        </h2>
        {content.film ? (
          <div className={styles.sim} data-reveal="scale">
            <UsageFilm content={content.film} files={usageFilmFiles()} />
          </div>
        ) : (
          <div className={styles.stage} aria-hidden="true" data-reveal="scale">
            <Robot look={content.sceneLook} className={styles.stageRobot} />
          </div>
        )}
        <p className={styles.sceneText} data-reveal>
          <span className={styles.sceneTextAccent}>{content.sceneAccent}</span> {content.sceneText}
        </p>
        <div className={styles.sceneCta} data-reveal data-reveal-delay="120">
          <PillLink link={content.cta} {...ACCENT} className={styles.pill} />
        </div>
      </div>

      <div className={styles.inner}>
        <h3 className={styles.lineupHeading} data-reveal>
          {content.rowTitle}
        </h3>
      </div>
      <HScroll gap={12} padStart={TRACK_PAD} padEnd={TRACK_PAD} className={styles.track} ariaLabel={content.rowTitle}>
        {content.cards.map((card, i) => (
          <div key={card.title} role="listitem" className={styles.item} data-reveal data-reveal-delay={i * 60}>
            <SmartLink href={card.href} className={cn(styles.card, "mealo-lift")}>
              {card.chip ? <span className={cn("mealo-chip", styles.cardChip)}>{card.chip}</span> : null}
              <span className={styles.cardArt} aria-hidden="true">
                <Robot look={card.look} className={styles.cardImg} />
                {card.bubble ? <span className={styles.cardBubble}>{card.bubble}</span> : null}
              </span>
              <h4 className={styles.cardTitle}>{card.title}</h4>
              <span className={styles.cardPrice}>{card.note}</span>
              <span className={styles.cardName}>{card.sub}</span>
            </SmartLink>
          </div>
        ))}
      </HScroll>

      <p className={cn("mealo-disclaimer", styles.disc)} data-reveal="fade">
        {content.cardsNote}
      </p>

      <div className={cn(styles.tile, styles.tileApp)} data-reveal>
        <div className={styles.device} aria-hidden="true">
          <LoopVideo src={app.video.src} poster={app.video.poster} className={styles.deviceClip} />
        </div>
        <div className={styles.tileCopy}>
          <h3 className={styles.tileHeading}>{app.title}</h3>
          <p className={styles.tileText}>{app.text}</p>
          <div className={styles.tileCta}>
            <PillLink link={app.cta} {...ACCENT} className={styles.pill} />
          </div>
        </div>
        <p className={styles.tileCaption}>{app.caption}</p>
      </div>

      <ReadScaleTile stat={content.stat} />

      <p className={cn("mealo-disclaimer", styles.discBottom)} data-reveal="fade">
        {content.footnote}
      </p>
    </section>
  );
}
