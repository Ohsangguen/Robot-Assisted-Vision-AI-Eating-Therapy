import Link from "next/link";
import { CONTACT_EMAIL } from "@/content/media";
import type { Locale } from "@/content/locale";
import { SITE } from "@/content/site";
import { UI } from "@/content/ui";
import { FooterLinkGroup } from "./FooterLinkGroup";
import { LangSwitch } from "./LangSwitch";
import { MealoMark } from "./ui/Logo";
import { SHOT } from "@/content/shots";
import { ShotImg } from "./sections/kit";
import { ArrowRightIcon, ExternalLinkIcon, MailIcon } from "./ui/icons";
import s from "./SiteFooter.module.css";

/** Black site footer: caregiver-web promo, link columns (accordions on mobile), legal row, giant wordmark. */
export function SiteFooter({ locale = "ko" }: { locale?: Locale }) {
  const site = SITE[locale];
  const ui = UI[locale];
  const f = ui.footer;
  return (
    <footer className={s.footer}>
      <div className={s.inner}>
        <div className={s.grid}>
          <div className={`${s.col} ${s.colA}`} data-reveal="fade">
            <div className={s.appCard}>
              <p className={s.appKicker}>{f.appKicker}</p>
              <h3 className={s.appTitle}>
                {f.appTitle[0]}
                <br />
                {f.appTitle[1]}
              </h3>
              <div className={s.qrCard}>
                <p className={s.qrCaption}>
                  {f.appCaption[0]}
                  <br />
                  {f.appCaption[1]}
                </p>
                <Link href={site.app.href} className={s.qrLink} aria-label={site.app.label}>
                  <ArrowRightIcon size={28} />
                </Link>
              </div>
              <p className={s.appPlatforms}>{f.appPlatforms}</p>
              <ShotImg shot={SHOT.heroLeft} alt={f.robotTitle} className={s.robot} />
            </div>
          </div>

          <div className={s.col} data-reveal="fade" data-reveal-delay="60">
            <FooterLinkGroup {...site.footerAudience} />
          </div>

          <div className={s.col} data-reveal="fade" data-reveal-delay="120">
            <FooterLinkGroup {...site.footerProduct} />
          </div>

          <div className={s.col} data-reveal="fade" data-reveal-delay="180">
            <FooterLinkGroup {...site.footerCompany} />
            <FooterLinkGroup {...site.footerContact} />
            <ul className={s.social} aria-label={f.contact}>
              <li>
                <a href={`mailto:${CONTACT_EMAIL}`} className={s.socialBtn} aria-label={`${f.email} ${CONTACT_EMAIL}`}>
                  <MailIcon size={20} />
                </a>
              </li>
            </ul>
            <Link href={site.app.href} className={s.hersCard}>
              <span className={s.hersThumb} aria-hidden="true">
                <ShotImg shot={SHOT.front} className={s.thumbImg} />
              </span>
              <span className={s.hersText}>
                <span className={s.hersName}>{site.app.label}</span>
                <span className={s.hersCaption}>{ui.nav.appCaption}</span>
              </span>
              <ExternalLinkIcon stroke="#fff" />
            </Link>
          </div>
        </div>

        <div className={s.bottom}>
          <div>
            <span className={s.sealMark} aria-hidden="true">
              <MealoMark size={56} mono="#fff" />
            </span>
          </div>
          <div className={s.legalBlock}>
            <ul className={s.legal}>
              {site.footerLegal.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={s.legalLink}>
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a href={`mailto:${CONTACT_EMAIL}`} className={s.legalLink}>
                  {CONTACT_EMAIL}
                </a>
              </li>
              <li>
                <LangSwitch locale={locale} tone="dark" className={s.lang} />
              </li>
            </ul>
            <p className={s.copyright}>
              {site.copyright}. {f.rights}
            </p>
            <p className={s.notices}>{site.notices.join(" ")}</p>
          </div>
        </div>
      </div>

      <div className={s.wordmarkWrap} aria-hidden="true">
        <svg viewBox="0 0 404 139" className={s.wordmark}>
          <text x="0" y="126" fontSize="158" textLength="404" lengthAdjust="spacingAndGlyphs">
            Mealo
          </text>
        </svg>
      </div>
    </footer>
  );
}
