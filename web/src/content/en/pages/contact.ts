import type { ContactPage } from "@/content/pages/types";

/** Slugs match the Korean form so `?type=` links work in both languages. */
export const contact: ContactPage = {
  meta: {
    title: "Contact us",
    description:
      "Want Mealo at mealtimes in your care home, rehabilitation center, special school or disability facility? Tell us about your organization by email.",
  },
  facilityTypes: [
    { slug: "care-home", label: "Aged care facility" },
    { slug: "rehab", label: "Rehabilitation hospital or center" },
    { slug: "special-school", label: "Special school" },
    { slug: "disability-facility", label: "Residential or day facility for people with disabilities" },
    { slug: "other", label: "Other organization" },
  ],
  copy: {
    eyebrow: "Contact us",
    title: "Tell us about\nyour mealtimes",
    lede: "Your facility type and the number of people you support are enough to start. We'll find the right setup for your dining room together.",
    how: {
      title: "How this form works",
      body: "“Send with your email app” opens a draft containing what you wrote in your own email app. Nothing is sent to this site's server. Your inquiry reaches us only when you press send in your email app.",
    },
    direct: {
      title: "Or email us directly",
      copy: "Copy address",
      copied: "Copied",
    },
    form: {
      title: "Write your inquiry",
      org: "Organization",
      type: "Facility type",
      typePlaceholder: "Select one",
      count: "Number of people supported",
      countHint: "A rough number is fine",
      name: "Your name",
      email: "Email",
      message: "Message",
      messageHint: "Tell us about your mealtimes, your questions and your timing",
      submit: "Send with your email app",
      required: "Required",
      errors: {
        org: "Please enter your organization.",
        name: "Please enter your name.",
        email: "Please check the email address.",
      },
      opened:
        "Your email app should now be open. Press send there to reach us. If it didn't open, you can write to the address shown on this page.",
    },
  },
  mail: {
    subjectPrefix: "[Mealo inquiry]",
    intro: "Hello, we would like to ask about bringing Mealo to our organization.",
    org: "Organization",
    type: "Facility type",
    count: "Number of people supported",
    name: "Contact name",
    replyTo: "Reply email",
    message: "Message",
    noType: "Not selected",
    noCount: "Not provided",
    noMessage: "(No message)",
  },
};
