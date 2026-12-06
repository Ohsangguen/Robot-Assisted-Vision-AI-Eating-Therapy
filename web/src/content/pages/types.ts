import type { CardItem } from "@/components/mealo/page/Cards";
import type { HeroAction } from "@/components/mealo/page/PageHero";
import type { FaqGroup } from "./faq";

export type PageMeta = { title: string; description: string };
type PageLink = { label: string; href: string };
type Closing = { title: string; body: string };

export type ProductPage = {
  meta: PageMeta;
  hero: { eyebrow: string; title: string; accent: string; lede: string; actions: HeroAction[] };
  /** accessible name of the robot drawing in the hero */
  heroArtTitle: string;
  photo: { title: string; imageAlt: string; points: { title: string; text: string }[] };
  box: { title: string; lede: string; items: CardItem[] };
  start: { title: string; lede: string; steps: CardItem[] };
  closing: Closing;
  closingSecondary: PageLink;
};

export type FacilityType = { slug: string; label: string };

export type ContactCopy = {
  eyebrow: string;
  title: string;
  lede: string;
  how: { title: string; body: string };
  direct: { title: string; copy: string; copied: string };
  form: {
    title: string;
    org: string;
    type: string;
    typePlaceholder: string;
    count: string;
    countHint: string;
    name: string;
    email: string;
    message: string;
    messageHint: string;
    submit: string;
    required: string;
    errors: { org: string; name: string; email: string };
    opened: string;
  };
};

/** Words of the generated mail draft. */
export type ContactMail = {
  subjectPrefix: string;
  intro: string;
  org: string;
  type: string;
  count: string;
  name: string;
  replyTo: string;
  message: string;
  noType: string;
  noCount: string;
  noMessage: string;
};

export type ContactPage = { meta: PageMeta; copy: ContactCopy; facilityTypes: readonly FacilityType[]; mail: ContactMail };

export type FaqPage = {
  meta: PageMeta;
  hero: { eyebrow: string; title: string; accent: string; lede: string };
  tocLabel: string;
  groups: FaqGroup[];
  closing: Closing;
  closingSecondary: PageLink;
};

export type DataPage = {
  meta: PageMeta;
  hero: { eyebrow: string; title: string; accent: string; lede: string; actions: HeroAction[] };
  principles: { title: string; items: CardItem[] };
  notice: Closing;
  closing: Closing;
  closingSecondary: PageLink;
};

export type PagesContent = { product: ProductPage; contact: ContactPage; faq: FaqPage; data: DataPage };
