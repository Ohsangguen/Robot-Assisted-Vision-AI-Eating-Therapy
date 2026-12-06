import type { DataPage } from "@/content/pages/types";
import { APP_CTA_EN } from "@/content/site.en";

export const data: DataPage = {
  meta: {
    title: "Data principles",
    description: "Mealo does not store video, and records carry only an ID number. The four principles for how we handle records.",
  },
  hero: {
    eyebrow: "Data principles",
    title: "No video is kept.",
    accent: "Only the record.",
    lede: "A meal is a private moment. So we built Mealo this way from the start.",
    actions: [
      { label: "Contact us", href: "/contact", primary: true },
      { label: "FAQ", href: "/faq" },
    ],
  },
  principles: {
    title: "Four principles",
    items: [
      { title: "Video is never stored", text: "Camera video is processed on the phone right away and is not saved." },
      { title: "Records use numbers only", text: "Measurement records hold no names or contact details, only a number such as “M-0001”." },
      { title: "The name table is kept apart", text: "The table that says who is which number lives in a different place, under different permissions." },
      { title: "Hide names, see numbers", text: "Turn off the “show names on screen” setting in the caregiver web and every screen switches to numbers." },
    ],
  },
  notice: {
    title: "This is not a statement of legal compliance",
    body: "These principles describe how Mealo handles records. Pseudonymization, consent, retention periods and deletion need to be confirmed by your organization and its IRB. Mealo is not a tool for diagnosis or treatment.",
  },
  closing: {
    title: "We'll check it against\nyour standards together",
    body: "Consent procedures and storage rules differ by organization. We go through them with you in consultation.",
  },
  closingSecondary: { label: APP_CTA_EN, href: "/app" },
};
