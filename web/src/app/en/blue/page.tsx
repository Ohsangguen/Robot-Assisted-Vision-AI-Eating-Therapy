import { LandingPage } from "@/components/mealo/LandingPage";
import { universalEn } from "@/content/en/universal";
import { pageMetadata } from "@/content/pages";

export const metadata = { ...pageMetadata({}, "/", "en"), robots: { index: false, follow: false } };

export default function HomeEnBlue() {
  return <LandingPage content={universalEn} locale="en" theme="blue" />;
}
