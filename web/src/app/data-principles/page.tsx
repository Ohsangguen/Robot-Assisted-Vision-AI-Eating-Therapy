import { PAGES, pageMetadata } from "@/content/pages";
import { DataPrinciplesView } from "./DataPrinciplesView";

export const metadata = pageMetadata(PAGES.ko.data.meta, "/data-principles", "ko");

export default function DataPrinciplesPage() {
  return <DataPrinciplesView locale="ko" />;
}
