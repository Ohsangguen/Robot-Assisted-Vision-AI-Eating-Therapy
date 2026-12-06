import type { LandingContent } from "@/components/mealo/LandingPage";
import type { PromoContent } from "@/components/mealo/PromoBanner";
import type { InquiryContent } from "@/components/mealo/sections/InquirySection";
import { localizeLinks } from "@/content/locale";
import { inquiry as inquiryKo } from "@/content/universal/inquiry";
import { audience } from "./audience";
import { caregiver } from "./caregiver";
import { character } from "./character";
import { hero } from "./hero";
import { how } from "./how";
import { read } from "./read";
import { research } from "./research";

export const promo: PromoContent = {
  text: "Mealo, the little robot on wheels",
  chip: "Take a look",
  href: "/product",
};

export const INQUIRY_FORM = {
  fieldLabel: "Email",
  submitLabel: "Continue your inquiry",
  errorText: "Please check the email address.",
  note: "On the next screen, add your organization's details and your email app will open. This site does not store what you enter on a server.",
};

export const inquiry: InquiryContent = {
  ...INQUIRY_FORM,
  title: "Put Mealo on your tables",
  lede: "One phone and one Mealo are all it takes to start.",
  robot: inquiryKo.robot,
};

/** Written with Korean-site paths; `localizeLinks` moves every internal link under /en. */
export const universalEn: LandingContent = localizeLinks<LandingContent>(
  { promo, hero, read, character, how, audience, caregiver, research, inquiry },
  "en",
);
