import type { Metadata } from "next";
import { RecordsScreen } from "@/components/app/screens/RecordsScreen";

export const metadata: Metadata = { title: "식사 기록" };

export default function Page() {
  return <RecordsScreen />;
}
