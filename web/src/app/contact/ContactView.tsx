import { Suspense } from "react";
import { PageShell } from "@/components/mealo/PageShell";
import { ShotImg } from "@/components/mealo/sections/kit";
import { SHOT } from "@/content/shots";
import type { Locale } from "@/content/locale";
import { PAGES } from "@/content/pages";
import { ContactForm } from "./ContactForm";
import { CopyEmail } from "./CopyEmail";
import { HiddenFiles } from "./HiddenFiles";
import s from "./contact.module.css";
import f from "./form.module.css";

export function ContactView({ locale }: { locale: Locale }) {
  const page = PAGES[locale].contact;
  const c = page.copy;
  return (
    <PageShell locale={locale}>
      <section className={s.wrap} aria-labelledby="page-title">
        <div className={s.card}>
          <div className={s.intro}>
            <p className={s.eyebrow}>{c.eyebrow}</p>
            <h1 id="page-title" className={s.title}>
              {c.title}
            </h1>
            <p className={s.lede}>{c.lede}</p>

            <div className={s.direct}>
              <p className={s.blockTitle}>{c.direct.title}</p>
              <CopyEmail label={c.direct.copy} copiedLabel={c.direct.copied} />
            </div>

            <div className={s.how}>
              <p className={s.blockTitle}>{c.how.title}</p>
              <p>{c.how.body}</p>
            </div>

            <HiddenFiles>
              <ShotImg shot={SHOT.docking} className={s.robot} />
            </HiddenFiles>
          </div>

          <div className={s.formCol}>
            <Suspense fallback={<div className={f.fallback} aria-hidden="true" />}>
              <ContactForm copy={c.form} facilityTypes={page.facilityTypes} mail={page.mail} />
            </Suspense>
          </div>
        </div>
      </section>
    </PageShell>
  );
}
