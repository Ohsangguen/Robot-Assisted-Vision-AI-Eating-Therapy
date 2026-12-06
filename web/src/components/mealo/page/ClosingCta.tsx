import { localizeHref, type Locale } from "@/content/locale";
import { CONTACT_EMAIL } from "@/content/media";
import { UI } from "@/content/ui";
import { PillLink } from "../ui/PillLink";
import { SHOT } from "@/content/shots";
import { ShotImg } from "../sections/kit";
import s from "./ClosingCta.module.css";

type ClosingCtaProps = {
  title: string;
  body: string;
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
  locale?: Locale;
};

/** Closing card in the landing's inquiry-card look: warm brown, robot on the right, pills on the left. */
export function ClosingCta({ title, body, primary: given, secondary, locale = "ko" }: ClosingCtaProps) {
  const ui = UI[locale].closing;
  const primary = given ?? { label: ui.primary, href: localizeHref("/contact", locale) };
  return (
    <section className={s.section} aria-labelledby="closing-title">
      <div className={s.card} data-reveal="scale">
        <div className={s.bg} aria-hidden="true">
          <ShotImg shot={SHOT.heroSm} className={s.robot} />
        </div>
        <div className={s.content}>
          <h2 id="closing-title" className={s.title}>
            {title}
          </h2>
          <p className={s.body}>{body}</p>
          <div className={s.actions}>
            <PillLink href={primary.href} bg="var(--t-inq-submit-bg, #000)" fg="var(--t-inq-submit-fg, #fff)">
              {primary.label}
            </PillLink>
            {secondary ? (
              <PillLink href={secondary.href} glass>
                {secondary.label}
              </PillLink>
            ) : null}
          </div>
          <p className={s.mail}>
            {ui.mailLine} <a href={"mailto:" + CONTACT_EMAIL}>{CONTACT_EMAIL}</a>
          </p>
        </div>
      </div>
    </section>
  );
}
