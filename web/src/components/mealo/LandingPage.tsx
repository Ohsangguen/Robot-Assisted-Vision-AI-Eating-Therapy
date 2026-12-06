import type { Locale } from "@/content/locale";
import { CompareSwitch } from "./CompareSwitch";
import { PageShell, type PromoContent, type SiteTheme } from "./PageShell";
import { AudienceSection, type AudienceContent } from "./sections/AudienceSection";
import { CaregiverWebSection, type CaregiverWebContent } from "./sections/CaregiverWebSection";
import { CharacterSection, type CharacterContent } from "./sections/CharacterSection";
import { HeroSection, type HeroContent } from "./sections/HeroSection";
import { HowSection, type HowContent } from "./sections/HowSection";
import { InquirySection, type InquiryContent } from "./sections/InquirySection";
import { ReadSection, type ReadContent } from "./sections/ReadSection";
import { ResearchSection, type ResearchContent } from "./sections/ResearchSection";

export type LandingContent = {
  promo: PromoContent;
  hero: HeroContent;
  read: ReadContent;
  character: CharacterContent;
  how: HowContent;
  audience: AudienceContent;
  caregiver: CaregiverWebContent;
  research: ResearchContent;
  inquiry: InquiryContent;
};

type LandingPageProps = { content: LandingContent; locale?: Locale; theme?: SiteTheme };

/** One landing layout, two content sets (universal and 지적장애인), two colour versions (see SiteTheme). */
export function LandingPage({ content, locale = "ko", theme = "classic" }: LandingPageProps) {
  return (
    <PageShell promo={content.promo} locale={locale} theme={theme}>
      <HeroSection content={content.hero} />
      <ReadSection content={content.read} />
      <CharacterSection content={content.character} locale={locale} />
      <HowSection content={content.how} locale={locale} />
      <AudienceSection content={content.audience} />
      <CaregiverWebSection content={content.caregiver} locale={locale} />
      <ResearchSection content={content.research} />
      <InquirySection content={content.inquiry} locale={locale} />
      <CompareSwitch theme={theme} locale={locale} />
    </PageShell>
  );
}
