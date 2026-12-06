import type { ReactNode } from "react";
import { PageShell } from "@/components/mealo/PageShell";
import { Band } from "@/components/mealo/page/Band";
import { CardGrid } from "@/components/mealo/page/Cards";
import { ClosingCta } from "@/components/mealo/page/ClosingCta";
import { PageHero } from "@/components/mealo/page/PageHero";
import { AppShot } from "@/components/mealo/sections/AppShot";
import { LoopVideo } from "@/components/mealo/sections/LoopVideo";
import { PhoneClip, ShotImg } from "@/components/mealo/sections/kit";
import type { Locale } from "@/content/locale";
import { VIDEO } from "@/content/media";
import { PAGES } from "@/content/pages";
import { PRODUCT_DESIGN } from "@/content/pages/product-design";
import { SHOT } from "@/content/shots";
import { Explore3D } from "./Explore3D";
import x from "./explore.module.css";
import s from "./product.module.css";

const BOX_ART: ReactNode[] = [
  <ShotImg key="base" shot={SHOT.base} className={s.boxCut} />,
  <PhoneClip key="app" video={VIDEO.faceChew} className={s.boxPhone} />,
  <AppShot key="web" shot={SHOT.appToday} frame="browser" ratio="16 / 10" className={s.boxApp} />,
  <AppShot key="report" shot={SHOT.appReport} frame="doc" ratio="1 / 0.78" className={s.boxDoc} />,
];

export function ProductView({ locale }: { locale: Locale }) {
  const c = PAGES[locale].product;
  const d = PRODUCT_DESIGN[locale];
  return (
    <PageShell locale={locale}>
      <PageHero tone="brown" {...c.hero}>
        <ShotImg shot={SHOT.hero} alt={c.heroArtTitle} eager className={s.heroRobot} />
      </PageHero>

      <section id="base" className={s.photoSection} aria-labelledby="base-title">
        <div className={s.photoTile} data-reveal="scale">
          <ShotImg shot={SHOT.docking} alt={c.photo.imageAlt} className={s.photo} />
          <div className={s.photoText}>
            <h2 id="base-title" className={s.photoTitle}>
              {c.photo.title}
            </h2>
            <ul className={s.points}>
              {c.photo.points.map((point) => (
                <li key={point.title}>
                  <strong>{point.title}</strong>
                  <span>{point.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="explore" className={x.block} aria-labelledby="explore-title">
        <div className={x.head}>
          <h2 id="explore-title" className={x.title}>
            {d.explore.title}
          </h2>
          <p className={x.lede}>{d.explore.lede}</p>
        </div>
        <Explore3D locale={locale} frameTitle={d.explore.frameTitle} posterAlt={d.explore.posterAlt} loading={d.explore.loading} />
      </section>

      <section id="views" className={x.block} aria-labelledby="views-title">
        <div className={x.head}>
          <h2 id="views-title" className={x.title}>
            {d.views.title}
          </h2>
          <p className={x.lede}>{d.views.lede}</p>
        </div>
        <ul className={x.views}>
          {d.views.items.map((item, i) => (
            <li key={item.shot.src} className={x.view} data-reveal="scale" data-reveal-delay={String((i % 4) * 60)}>
              <ShotImg shot={item.shot} alt={item.alt} className={x.viewImg} />
              <span className={x.caption}>{item.caption}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="spec" className={x.block} aria-labelledby="spec-title">
        <div className={x.head}>
          <h2 id="spec-title" className={x.title}>
            {d.spec.title}
          </h2>
          <p className={x.lede}>{d.spec.lede}</p>
        </div>
        <dl className={x.spec}>
          {d.spec.rows.map((row) => (
            <div key={row.label} className={x.specRow}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
        <p className={x.note}>{d.spec.note}</p>
      </section>

      <Band id="box" tone="navy" title={c.box.title} lede={c.box.lede}>
        <CardGrid items={c.box.items.map((item, i) => ({ ...item, art: BOX_ART[i] }))} cols={4} variant="glass" />
      </Band>

      <section id="drafts" className={x.block} aria-labelledby="drafts-title">
        <div className={x.head}>
          <h2 id="drafts-title" className={x.title}>
            {d.drafts.title}
          </h2>
          <p className={x.lede}>{d.drafts.lede}</p>
        </div>
        <ul className={x.drafts}>
          {d.drafts.items.map((item) => (
            <li key={item.video.src} className={x.draft} data-reveal="scale">
              <LoopVideo src={item.video.src} poster={item.video.poster} className={x.draftClip} style={{ aspectRatio: item.ratio }} label={item.title} />
              <h3 className={x.draftTitle}>{item.title}</h3>
              <p className={x.draftText}>{item.text}</p>
            </li>
          ))}
        </ul>
        <p className={x.note}>{d.drafts.note}</p>
      </section>

      <Band id="start" tone="cream" title={c.start.title} lede={c.start.lede}>
        <CardGrid items={c.start.steps} cols={3} variant="white" numbered />
      </Band>

      <ClosingCta {...c.closing} secondary={c.closingSecondary} locale={locale} />
    </PageShell>
  );
}
