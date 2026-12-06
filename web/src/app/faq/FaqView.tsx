import Link from "next/link";
import { PageShell } from "@/components/mealo/PageShell";
import { ClosingCta } from "@/components/mealo/page/ClosingCta";
import { PageHero } from "@/components/mealo/page/PageHero";
import { ShotImg } from "@/components/mealo/sections/kit";
import { SHOT } from "@/content/shots";
import { ArrowRightIcon, PlusIcon } from "@/components/mealo/ui/icons";
import type { Locale } from "@/content/locale";
import { PAGES } from "@/content/pages";
import s from "./faq.module.css";

export function FaqView({ locale }: { locale: Locale }) {
  const c = PAGES[locale].faq;
  return (
    <PageShell locale={locale}>
      <PageHero {...c.hero}>
        <ShotImg shot={SHOT.turnLeft} eager className={s.heroRobot} />
      </PageHero>

      <div className={s.layout}>
        <nav className={s.toc} aria-label={c.tocLabel}>
          <ul>
            {c.groups.map((group) => (
              <li key={group.id}>
                <a href={"#" + group.id}>{group.title}</a>
              </li>
            ))}
          </ul>
        </nav>

        {c.groups.map((group) => (
          <section key={group.id} id={group.id} className={s.group} aria-labelledby={group.id + "-title"}>
            <h2 id={group.id + "-title"} className={s.groupTitle} data-reveal>
              {group.title}
            </h2>
            <div className={s.list} data-reveal data-reveal-delay="80">
              {group.items.map((item) => (
                <details key={item.q} className={s.item}>
                  <summary className={s.q}>
                    <span>{item.q}</span>
                    <span className={s.icon} aria-hidden="true">
                      <PlusIcon size={18} />
                    </span>
                  </summary>
                  <div className={s.a}>
                    {item.a.map((para) => (
                      <p key={para}>{para}</p>
                    ))}
                    {item.link ? (
                      <Link href={item.link.href} className={s.link}>
                        {item.link.label}
                        <ArrowRightIcon size={16} />
                      </Link>
                    ) : null}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <ClosingCta {...c.closing} secondary={c.closingSecondary} locale={locale} />
    </PageShell>
  );
}
