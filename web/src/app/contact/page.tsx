import { PAGES, pageMetadata } from "@/content/pages";
import { ContactView } from "./ContactView";

export const metadata = pageMetadata(PAGES.ko.contact.meta, "/contact", "ko");

export default function ContactPage() {
  return <ContactView locale="ko" />;
}
