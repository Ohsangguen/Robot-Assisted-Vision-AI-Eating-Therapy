import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { AudienceArt, type AudienceArtName } from "../ui/AudienceArt";
import { ChevronRightIcon } from "../ui/icons";
import { HeroCatPhoto } from "./HeroCatPhoto";
import { Robot, SmartLink, type RobotLook } from "./kit";
import { SHOT } from "@/content/shots";
import { AppShot } from "./AppShot";
import styles from "./HeroSection.module.css";

export type HeroFeatured = {
  href: string;
  lead: string;
  accent: string;
  label: string;
  /** robot: the robot alone on the warm tile; web: the a real screenshot of the caregiver web in a browser frame */
  art: "robot" | "web";
  look: RobotLook;
  /** shown on hover / focus */
  hoverLook: RobotLook;
};

export type HeroCategoryVisual = { kind: "photo"; src: string; alt?: string } | { kind: "art"; name: AudienceArtName };

export type HeroCategory = {
  href: string;
  lead: string;
  word: string;
  leadColor: string;
  wordColor: string;
  /** tile colour on hover */
  accent: string;
  look: RobotLook;
  hoverLook: RobotLook;
  /** what the tile shows at its right; the robot when omitted (and when a photo fails to load) */
  visual?: HeroCategoryVisual;
};

function CatVisual({ cat }: { cat: HeroCategory }) {
  const robots = (
    <>
      <Robot look={cat.look} shadow={false} className={styles.catImg} />
      <Robot look={cat.hoverLook} shadow={false} className={cn(styles.catImg, styles.catImgHover)} />
    </>
  );
  if (cat.visual?.kind === "photo") return <HeroCatPhoto src={cat.visual.src} alt={cat.visual.alt} className={styles.catPhoto} fallback={robots} />;
  if (cat.visual?.kind === "art") {
    return (
      <>
        <AudienceArt name={cat.visual.name} className={cn(styles.catImg, styles.catDrawn)} />
        <AudienceArt name={cat.visual.name} hover className={cn(styles.catImg, styles.catDrawn, styles.catImgHover)} />
      </>
    );
  }
  return robots;
}

export type HeroContent = {
  titleLead: string;
  titleAccent: string;
  featured: [HeroFeatured, HeroFeatured];
  categories: HeroCategory[];
};

export function HeroSection({ content }: { content: HeroContent }) {
  return (
    <section id="hero" className={styles.hero} aria-labelledby="hero-title">
      <h1 id="hero-title" className={styles.title} data-reveal>
        {content.titleLead} <span className={styles.titleAccent}>{content.titleAccent}</span>
      </h1>

      <div className={styles.featured}>
        {content.featured.map((tile, i) => (
          <SmartLink
            key={tile.href}
            href={tile.href}
            className={cn(styles.tile, tile.art === "web" ? styles.tileWeb : styles.tileRobot)}
            data-reveal
            data-reveal-delay={80 + i * 80}
          >
            <span className={styles.tileArt} aria-hidden="true">
              <span className={styles.tileGlow} />
              {tile.art === "web" ? (
                <AppShot shot={SHOT.appToday} frame="browser" ratio="16 / 9.4" eager className={styles.tileWebArt} />
              ) : tile.look.img ? (
                <Robot look={tile.look} eager className={styles.tileShot} />
              ) : (
                <>
                  <Robot look={tile.look} className={styles.tileImg} />
                  <Robot look={tile.hoverLook} className={cn(styles.tileImg, styles.tileImgHover)} />
                </>
              )}
            </span>
            <h3 className={styles.tileTitle}>
              {tile.lead}
              <span className={styles.tileTitleAccent}>{tile.accent}</span>
            </h3>
            <span className={styles.tileLabel}>{tile.label}</span>
            <span className={styles.tileChevron}>
              <ChevronRightIcon stroke="currentColor" />
            </span>
          </SmartLink>
        ))}
      </div>

      <div className={styles.cats}>
        {content.categories.map((cat, i) => (
          <SmartLink
            key={cat.word}
            href={cat.href}
            className={styles.cat}
            style={{ "--cat-accent": cat.accent, "--cat-lead": cat.leadColor, "--cat-word": cat.wordColor } as CSSProperties}
            data-reveal
            data-reveal-delay={200 + i * 60}
          >
            <span className={styles.catText}>
              <span className={styles.catLead}>{cat.lead}</span> <span className={styles.catWord}>{cat.word}</span>
            </span>
            <span className={styles.catArt} aria-hidden="true">
              <CatVisual cat={cat} />
            </span>
            <span className={styles.catChevron}>
              <ChevronRightIcon stroke="currentColor" />
            </span>
          </SmartLink>
        ))}
      </div>
    </section>
  );
}
