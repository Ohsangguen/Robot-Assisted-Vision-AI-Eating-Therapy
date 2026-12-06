import type { Metadata } from "next";
import { MeasureScreen } from "@/components/app/screens/MeasureScreen";

export const metadata: Metadata = { title: "식사 측정" };

export default function Page() {
  return <MeasureScreen />;
}
