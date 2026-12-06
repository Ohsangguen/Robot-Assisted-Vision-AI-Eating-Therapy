import { LandingPage } from "@/components/mealo/LandingPage";
import { intellectualEn, intellectualMetaEn } from "@/content/en/intellectual";
import { pageMetadata } from "@/content/pages";

export const metadata = pageMetadata(intellectualMetaEn, "/intellectual-disability", "en");

export default function IntellectualDisabilityPageEn() {
  return <LandingPage content={intellectualEn} locale="en" />;
}
