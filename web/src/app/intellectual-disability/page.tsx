import { LandingPage } from "@/components/mealo/LandingPage";
import { intellectual } from "@/content/intellectual";
import { pageMetadata } from "@/content/pages";

export const metadata = pageMetadata(
  {
    title: "지적장애인의 식사를 위한 Mealo",
    description: "덜 씹고 삼키거나 빨리 먹는 순간을 한 입마다 알려 주고 기록으로 남깁니다. 생활지도사·특수교사·보호자를 위한 Mealo.",
  },
  "/intellectual-disability",
  "ko",
);

export default function IntellectualDisabilityPage() {
  return <LandingPage content={intellectual} />;
}
