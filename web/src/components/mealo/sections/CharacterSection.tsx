import type { Locale } from "@/content/locale";
import { cn } from "@/lib/utils";
import { HScroll } from "../ui/HScroll";
import { FactCarousel, type FactSlide } from "./FactCarousel";
import { LoopVideo } from "./LoopVideo";
import { PillLink, Robot, SmartLink, type LinkRef, type RobotLook, type VideoRef } from "./kit";
import styles from "./CharacterSection.module.css";

export type GuideCard = {
  /** state name, shown as the grey chip */
  state: string;
  /** who the line is for or what kind it is, shown as the blue chip */
  tag: string;
  /** the big line on screen (exact product string) */
  title: string;
  /** the small line under it (exact product string) */
  sub: string;
  note?: string;
  look: RobotLook;
};

export type CharacterContent = {
  titleLines: [string, string];
  pills: [LinkRef, LinkRef];
  /** framed clips of the confirmed face shown large in the section hero; `ratio` is the clip's aspect, e.g. "16 / 9" */
  screen: { players: { video: VideoRef; ratio: string }[] };
  subhead: string;
  cards: GuideCard[];
  cardsNote: string;
  quiz: { title: string; options: LinkRef[] };
  facts: { label: string; slides: FactSlide[] };
  footnote: string;
};

export function CharacterSection({ content, locale = "ko" }: { content: CharacterContent; locale?: Locale }) {
  const { screen, quiz, facts } = content;
  return (
    <section id="character" className={cn("mealo-section-card", styles.section)} aria-labelledby="character-title">
      <div className={styles.bg} aria-hidden="true" />
      {screen.players.length ? (
        <div className={styles.players} aria-hidden="true" data-reveal="scale">
          {screen.players.map((player) => (
            <span key={player.video.src} className={styles.player} style={{ aspectRatio: player.ratio }}>
              <LoopVideo src={player.video.src} poster={player.video.poster} className={styles.playerClip} />
            </span>
          ))}
        </div>
      ) : null}

      <div className={cn("mealo-container", styles.hero)}>
        <h2 id="character-title" className={styles.headline} data-reveal>
          {content.titleLines[0]}
          <br />
          {content.titleLines[1]}
        </h2>
        <div className={styles.heroActions} data-reveal data-reveal-delay="100">
          <PillLink link={content.pills[0]} bg="var(--t-char-pill-bg, var(--mealo-sex-blue))" fg="var(--t-char-pill-fg, #fff)" arrow className={styles.heroPill} />
          <PillLink link={content.pills[1]} glass className={styles.heroPill} />
        </div>
      </div>

      <h3 className={cn("mealo-container", styles.subhead)} data-reveal>
        {content.subhead}
      </h3>

      <HScroll gap={10} className={styles.track} ariaLabel={content.subhead}>
        {content.cards.map((card, i) => (
          <div key={card.state} role="listitem" className={styles.item} data-reveal data-reveal-delay={i * 60}>
            <article className={styles.card}>
              <div className={styles.chips}>
                <span className={cn("mealo-chip", styles.chipGrey)}>{card.state}</span>
                <span className={cn("mealo-chip", styles.chipBlue)}>{card.tag}</span>
              </div>
              <div className={styles.rule} />
              <h4 className={styles.cardTitle}>{card.title}</h4>
              <p className={styles.cardSub}>{card.sub}</p>
              {card.note ? <p className={styles.cardPrice}>{card.note}</p> : null}
              <Robot look={card.look} className={styles.cardArt} />
            </article>
          </div>
        ))}
      </HScroll>

      <p className={cn("mealo-disclaimer", styles.disclaimer)} data-reveal="fade">
        {content.cardsNote}
      </p>

      <div className={styles.bento}>
        <div className={styles.quiz} data-reveal="scale">
          <h3 className={styles.quizTitle}>{quiz.title}</h3>
          <div className={styles.quizOptions}>
            {quiz.options.map((option) => (
              <SmartLink key={option.href} href={option.href} className={styles.quizBtn}>
                {option.label}
              </SmartLink>
            ))}
          </div>
        </div>
        <FactCarousel label={facts.label} slides={facts.slides} locale={locale} />
      </div>

      <p className={styles.footnote} data-reveal="fade">
        {content.footnote}
      </p>
    </section>
  );
}
