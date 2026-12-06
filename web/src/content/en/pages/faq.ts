import type { FaqGroup } from "@/content/pages/faq";
import type { FaqPage } from "@/content/pages/types";
import { APP_CTA_EN } from "@/content/site.en";

const groups: FaqGroup[] = [
  {
    id: "product",
    title: "Product",
    items: [
      {
        q: "What is Mealo?",
        a: ["A small robot on wheels that sits on the dining table. Set a phone on it and it follows every bite, using the on-screen buddy and sounds to encourage chewing well. Caregivers get a bite-by-bite record."],
        link: { label: "See the product", href: "/product" },
      },
      {
        q: "Is anything attached to the body?",
        a: ["No. There are no electrodes or wearable sensors. Mealo reads with the camera only. The base just turns the camera and never touches the body."],
      },
      {
        q: "What equipment do we need?",
        a: ["One smartphone and one Mealo base. We'll confirm which phone models work when we talk."],
      },
      {
        q: "Is it a medical device?",
        a: ["No. Mealo starts as a non-medical device. It guides and records; it is not a tool for diagnosis or treatment."],
      },
      {
        q: "How much does it cost?",
        a: ["It depends on the size of your organization and your dining setup. Contact us and we'll go through it with you."],
        link: { label: "Contact us", href: "/contact" },
      },
    ],
  },
  {
    id: "measure",
    title: "Reading and guidance",
    items: [
      {
        q: "What does it read?",
        a: ["For each bite: chew count, bite force, the type of food, and when a spoonful goes in."],
      },
      {
        q: "How does it guide the person eating?",
        a: ["A sound plays with every chew. The on-screen buddy says “Slow down” when the pace is too fast and “Well chewed” when the bite reaches its target. Before the meal, the caregiver chooses the guidance style together with the person."],
      },
      {
        q: "Does it prevent accidents?",
        a: ["We make no such promise. Mealo watches the meal, gives guidance and keeps a record to support the caregiver's judgment. It does not replace a caregiver's attention."],
      },
    ],
  },
  {
    id: "data",
    title: "Data",
    items: [
      {
        q: "Is video stored?",
        a: ["No. Video is processed on the phone right away, and only the bite record is kept."],
        link: { label: "See our data principles", href: "/data-principles" },
      },
      {
        q: "Does it need the internet?",
        a: ["Reading, deciding and guiding all happen on the phone. Only a summary of each bite leaves it. We'll work out a setup that suits your network when we talk."],
      },
      {
        q: "Do records include names?",
        a: ["Measurement records carry only an ID number. The table that links numbers to names is kept apart: different storage, a different file, different permissions."],
      },
      {
        q: "Is the data in the caregiver web real?",
        a: ["No. Every person and record in the caregiver web you can open from this site is sample data. The demo's interface is in Korean."],
        link: { label: APP_CTA_EN, href: "/app" },
      },
    ],
  },
  {
    id: "adoption",
    title: "Getting started",
    items: [
      {
        q: "Where can it be used?",
        a: ["We built it for mealtimes in aged care facilities, rehabilitation, children's and developmental settings, residential and day facilities for people with disabilities, and special schools."],
      },
      {
        q: "How does getting started work?",
        a: ["Inquiry, consultation, a trial run, then full adoption. We set the schedule and scope together after hearing about your mealtimes."],
      },
      {
        q: "Is anyone using it now?",
        a: ["We are working with Pyeonggang House, a residential facility for people with severe disabilities, to select participants and introduce Mealo at real mealtimes. This is in progress."],
        link: { label: "Mealo for people with intellectual disabilities", href: "/intellectual-disability" },
      },
      {
        q: "Can it be used at home?",
        a: ["For now we are preparing for mealtimes in residential facilities and schools first. We plan to expand to care services and then to homes."],
      },
    ],
  },
];

export const faq: FaqPage = {
  meta: {
    title: "FAQ",
    description: "Answers to what organizations ask most about Mealo: the product, reading and guidance, data, and getting started.",
  },
  hero: {
    eyebrow: "FAQ",
    title: "Your questions,",
    accent: "answered",
    lede: "What organizations ask us most. If yours isn't here, send us an email.",
  },
  tocLabel: "Question groups",
  groups,
  closing: {
    title: "Have a question\nthat isn't here?",
    body: "Tell us about your situation and we'll answer with that in mind.",
  },
  closingSecondary: { label: "See the product", href: "/product" },
};
