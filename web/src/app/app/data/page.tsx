import type { Metadata } from "next";
import { DataScreen } from "@/components/app/screens/DataScreen";

export const metadata: Metadata = { title: "데이터 보관" };

export default function Page() {
  return <DataScreen />;
}
