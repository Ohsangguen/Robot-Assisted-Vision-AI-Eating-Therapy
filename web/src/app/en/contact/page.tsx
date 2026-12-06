import { ContactView } from "@/app/contact/ContactView";
import { PAGES, pageMetadata } from "@/content/pages";

export const metadata = pageMetadata(PAGES.en.contact.meta, "/contact", "en");

export default function ContactPageEn() {
  return <ContactView locale="en" />;
}
