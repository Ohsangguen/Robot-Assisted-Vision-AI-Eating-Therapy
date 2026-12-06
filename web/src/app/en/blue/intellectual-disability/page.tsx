import { LandingPage } from "@/components/mealo/LandingPage";
import { intellectualEn, intellectualMetaEn } from "@/content/en/intellectual";
import { pageMetadata } from "@/content/pages";

export const metadata = {
  ...pageMetadata(intellectualMetaEn, "/intellectual-disability", "en"),
  robots: { index: false, follow: false },
};

export default function IntellectualDisabilityEnBlue() {
  return <LandingPage content={intellectualEn} locale="en" theme="blue" />;
}
