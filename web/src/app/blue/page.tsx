import { LandingPage } from "@/components/mealo/LandingPage";
import { pageMetadata } from "@/content/pages";
import { universal } from "@/content/universal";

/** The landing in the blue colours, kept for comparing against the default (classic) theme. */
export const metadata = { ...pageMetadata({}, "/", "ko"), robots: { index: false, follow: false } };

export default function HomeBlue() {
  return <LandingPage content={universal} theme="blue" />;
}
