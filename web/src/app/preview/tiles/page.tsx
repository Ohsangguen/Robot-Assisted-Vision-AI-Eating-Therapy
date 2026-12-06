import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { HeroSection, type HeroCategoryVisual, type HeroContent } from "@/components/mealo/sections/HeroSection";
import type { AudienceArtName } from "@/components/mealo/ui/AudienceArt";
import { hero as intellectualHero } from "@/content/intellectual/hero";
import { hero } from "@/content/universal/hero";
import "@/components/mealo/theme-blue.css";
import "@/components/mealo/theme-blue-sections.css";

export const metadata: Metadata = { title: "Tile visuals preview", robots: { index: false, follow: false } };

const KEYS = ["aged", "rehab", "children", "disability"] as const;
const BEHAVIOURS: AudienceArtName[] = ["fast", "early", "cram", "leftover"];

const withVisuals = (base: HeroContent, visuals: HeroCategoryVisual[]): HeroContent => ({
  ...base,
  categories: base.categories.map((cat, i) => ({ ...cat, visual: visuals[i] })),
});

const VARIANTS: { key: string; label: string; content: HeroContent }[] = [
  { key: "a", label: "A · 로봇 (현재)", content: hero },
  { key: "b", label: "B · 실사 누끼", content: withVisuals(hero, KEYS.map((k) => ({ kind: "photo", src: `/media/img/aud-photo-${k}.png` }))) },
  { key: "c", label: "C · 일러스트", content: withVisuals(hero, KEYS.map((name) => ({ kind: "art", name }))) },
  { key: "d", label: "C′ · 일러스트 (지적장애 랜딩 · 행동 4종)", content: withVisuals(intellectualHero, BEHAVIOURS.map((name) => ({ kind: "art", name }))) },
];

const THEMES = [
  { theme: "classic", label: "기본 테마 (클래식)" },
  { theme: "blue", label: "파랑 테마 (/blue)" },
] as const;

const label: CSSProperties = {
  margin: 0,
  padding: "14px 33px 6px",
  font: "600 13px/1.4 var(--font-mealo)",
  letterSpacing: "0.02em",
  color: "#fff",
  background: "#1d1f24",
};

/** Owner's chooser: the hero with each candidate visual for the four small tiles, in both colour versions. */
export default function TilePreviewPage() {
  return (
    <div className="mealo no-reveal">
      {THEMES.map(({ theme, label: themeLabel }) => (
        <div key={theme} className="mealo no-reveal" data-theme={theme} data-preview-theme={theme}>
          {VARIANTS.map((variant) => (
            <div key={variant.key} data-preview-variant={variant.key}>
              <p style={label}>
                {themeLabel} — {variant.label}
              </p>
              <HeroSection content={variant.content} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
