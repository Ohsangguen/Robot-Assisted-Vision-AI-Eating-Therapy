import type { Metadata } from "next";
import { ReportPickScreen } from "@/components/app/screens/ReportPickScreen";

export const metadata: Metadata = { title: "리포트" };

export default function Page() {
  return <ReportPickScreen />;
}
