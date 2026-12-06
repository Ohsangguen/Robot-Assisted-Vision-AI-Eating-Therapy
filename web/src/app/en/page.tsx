import type { Metadata } from "next";
import { LandingPage } from "@/components/mealo/LandingPage";
import { universalEn } from "@/content/en/universal";
import { pageMetadata } from "@/content/pages";

export const metadata: Metadata = {
  ...pageMetadata({}, "/", "en"),
  title: { absolute: "Mealo — Reading bite force to support safer mealtimes" },
  description:
    "Mealo is a feeding-assist system that uses only a camera to read chew count and bite force for every bite, supporting mealtimes in aged care, rehabilitation and disability facilities.",
};

export default function HomeEn() {
  return <LandingPage content={universalEn} locale="en" />;
}
