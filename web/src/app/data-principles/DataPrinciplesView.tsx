import { PageShell } from "@/components/mealo/PageShell";
import { Band } from "@/components/mealo/page/Band";
import { CardGrid, Notice } from "@/components/mealo/page/Cards";
import { ClosingCta } from "@/components/mealo/page/ClosingCta";
import { PageHero } from "@/components/mealo/page/PageHero";
import type { Locale } from "@/content/locale";
import { PAGES } from "@/content/pages";

export function DataPrinciplesView({ locale }: { locale: Locale }) {
  const c = PAGES[locale].data;
  return (
    <PageShell locale={locale}>
      <PageHero {...c.hero} />

      <Band id="principles" title={c.principles.title}>
        <CardGrid items={c.principles.items} cols={2} numbered />
      </Band>

      <Notice title={c.notice.title}>{c.notice.body}</Notice>

      <ClosingCta {...c.closing} secondary={c.closingSecondary} locale={locale} />
    </PageShell>
  );
}
