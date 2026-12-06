import { PAGES, pageMetadata } from "@/content/pages";
import { FaqView } from "./FaqView";

export const metadata = pageMetadata(PAGES.ko.faq.meta, "/faq", "ko");

export default function FaqPage() {
  return <FaqView locale="ko" />;
}
