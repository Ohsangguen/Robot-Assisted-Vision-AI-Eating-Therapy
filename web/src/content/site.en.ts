import { localizeLinks } from "./locale";
import { CONTACT_EMAIL } from "./media";
import type { SiteData, SiteLink } from "./site";

/** Label used wherever an English page links to the Korean-only caregiver app. */
export const APP_CTA_EN = "Open the caregiver web (Korean demo)";
export const APP_CAPTION_EN = "Korean demo with sample data";

const app: SiteLink = { label: "Caregiver web (Korean demo)", href: "/app" };
const contact: SiteLink = { label: "Contact us", href: "/contact" };

const audience: SiteLink[] = [
  { label: "Aged care", href: "/#aged", desc: "Mealtimes in care homes and day care" },
  { label: "Rehabilitation", href: "/#rehab", desc: "Practice eating independently again" },
  { label: "Children", href: "/#children", desc: "Building the habit of chewing well" },
  { label: "Intellectual disabilities", href: "/intellectual-disability", desc: "For residential facilities and special schools" },
];

const plain = ({ label, href }: SiteLink): SiteLink => ({ label, href });

/** Written with Korean-site paths; `localizeLinks` moves every internal link under /en. */
export const SITE_EN: SiteData = localizeLinks<SiteData>(
  {
    home: "/en",
    app,
    contact,
    audience,
    nav: [{ label: "Product", href: "/product" }, { label: "FAQ", href: "/faq" }, contact],
    drawerExplore: [...audience.map(plain), { label: "Product", href: "/product" }, { label: "Caregiver web (Korean demo)", href: "/app" }],
    drawerCards: [
      { kicker: "Product", name: "Meet Mealo", href: "/product", eyes: "open", eyeColor: "#8fd6ff", led: ["#6fb8ff", "#c58bff"] },
      { kicker: "Guidance", name: "Chew reminders", href: "/#read", eyes: "happy", eyeColor: "#ffd27a", led: ["#ffc671", "#ff9f6b"] },
      { kicker: "Praise", name: "Well chewed", href: "/#character", eyes: "wink", eyeColor: "#b8f08a", led: ["#b8f08a", "#6fd6c0"] },
      { kicker: "Start", name: "Three easy steps", href: "/#how", eyes: "wide", eyeColor: "#ffb3c7", led: ["#ff9fb8", "#c58bff"] },
      { kicker: "Records", name: "Bite-by-bite records", href: "/#caregiver", eyes: "sleepy", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#8fd6ff"] },
    ],
    drawerLearn: [{ label: "FAQ", href: "/faq" }, { label: "Data principles", href: "/data-principles" }, contact],
    footerAudience: { title: "Who it's for", links: audience.map(plain) },
    footerProduct: {
      title: "Product",
      links: [
        { label: "Meet Mealo", href: "/product" },
        { label: "What's in the box", href: "/product#box" },
        { label: "Three steps to start", href: "/product#start" },
        { label: "Caregiver web", sub: APP_CAPTION_EN, href: "/app" },
      ],
    },
    footerCompany: {
      title: "Info",
      size: "md",
      links: [
        { label: "FAQ", href: "/faq" },
        { label: "Data principles", href: "/data-principles" },
      ],
    },
    footerContact: {
      title: "Contact",
      size: "md",
      links: [contact, { label: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` }],
    },
    footerLegal: [{ label: "Data principles", href: "/data-principles" }, { label: "FAQ", href: "/faq" }, contact],
    notices: [
      "Mealo guides and records mealtimes. It is not a tool for diagnosis or treatment.",
      "All people and records shown in the caregiver web are sample data.",
      "Screens and videos on this site are demonstrations made to explain features and may differ from the product in use.",
    ],
    copyright: "© 2026 OINS · Mealo",
  },
  "en",
);
