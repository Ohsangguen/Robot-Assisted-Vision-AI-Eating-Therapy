import { LandingPage } from "@/components/mealo/LandingPage";
import { pageMetadata } from "@/content/pages";
import { universal } from "@/content/universal";

export const metadata = pageMetadata({}, "/", "ko");

export default function Home() {
  return <LandingPage content={universal} />;
}
