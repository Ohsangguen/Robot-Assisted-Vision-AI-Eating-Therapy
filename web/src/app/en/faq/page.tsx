import { FaqView } from "@/app/faq/FaqView";
import { PAGES, pageMetadata } from "@/content/pages";

export const metadata = pageMetadata(PAGES.en.faq.meta, "/faq", "en");

export default function FaqPageEn() {
  return <FaqView locale="en" />;
}
