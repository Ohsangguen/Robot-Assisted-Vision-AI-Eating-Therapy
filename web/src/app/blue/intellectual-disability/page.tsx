import { LandingPage } from "@/components/mealo/LandingPage";
import { intellectual } from "@/content/intellectual";
import { pageMetadata } from "@/content/pages";

export const metadata = {
  ...pageMetadata({ title: "지적장애인의 식사를 위한 Mealo" }, "/intellectual-disability", "ko"),
  robots: { index: false, follow: false },
};

export default function IntellectualDisabilityBlue() {
  return <LandingPage content={intellectual} theme="blue" />;
}
