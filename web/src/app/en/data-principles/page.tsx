import { DataPrinciplesView } from "@/app/data-principles/DataPrinciplesView";
import { PAGES, pageMetadata } from "@/content/pages";

export const metadata = pageMetadata(PAGES.en.data.meta, "/data-principles", "en");

export default function DataPrinciplesPageEn() {
  return <DataPrinciplesView locale="en" />;
}
