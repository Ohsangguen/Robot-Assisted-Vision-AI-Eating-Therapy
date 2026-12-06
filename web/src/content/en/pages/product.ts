import type { ProductPage } from "@/content/pages/types";
import { APP_CTA_EN } from "@/content/site.en";

export const product: ProductPage = {
  meta: {
    title: "Product",
    description:
      "Mealo is a tabletop robot on wheels. Start with one phone and one Mealo. See what's in the box and the three steps to start.",
  },
  hero: {
    eyebrow: "Product",
    title: "The tabletop robot on wheels,",
    accent: "Mealo",
    lede: "Set a phone on it and Mealo follows every bite, gently reminding the eater to chew well.",
    actions: [
      { label: "Contact us", href: "/contact", primary: true },
      { label: APP_CTA_EN, href: "/app" },
    ],
  },
  heroArtTitle: "Mealo: a low black body on two large wheels, holding a phone that shows two blue eyes",
  photo: {
    title: "Set it down.\nYou're ready.",
    imageAlt: "A phone clamped in Mealo's mount. Two blue eyes show on the phone screen.",
    points: [
      { title: "One phone, one Mealo", text: "About 22 cm of table width is all it needs." },
      { title: "Nothing touches the body", text: "It only turns the camera. Nothing to wear or attach." },
      { title: "No video is stored", text: "Video is processed on the phone. Only the bite record is kept." },
    ],
  },
  box: {
    title: "What's in the box",
    lede: "A base, an app and the screen caregivers watch, all included.",
    items: [
      { label: "Base", title: "Mealo base", text: "A wheeled stand that holds the phone with a magnet and a clamp, and points the camera toward the person eating." },
      { label: "Measurement app", title: "Phone app", text: "Reads chew count and bite force as the on-screen buddy guides." },
      { label: "Caregiver screen", title: "Caregiver web", text: "Several mealtimes on one screen, with the people who need a look listed first." },
      { label: "Records", title: "Reports", text: "Sums up the bite records for any period you pick on a single page." },
    ],
  },
  start: {
    title: "Start in three steps",
    lede: "Nothing new to learn.",
    steps: [
      { title: "Set it down", text: "Put a phone on Mealo at the table and pick who is eating today." },
      { title: "Eat as usual", text: "Mealo counts along with every chew and says “Well chewed” when the bite is done." },
      { title: "Check the record", text: "After the meal, a bite-by-bite record is waiting in the caregiver web." },
    ],
  },
  closing: {
    title: "Want Mealo\non your tables?",
    body: "Tell us about your mealtimes and we'll find the right setup together.",
  },
  closingSecondary: { label: "FAQ", href: "/faq" },
};
