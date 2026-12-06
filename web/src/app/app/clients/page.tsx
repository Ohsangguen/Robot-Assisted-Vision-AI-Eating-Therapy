import type { Metadata } from "next";
import { ClientsScreen } from "@/components/app/screens/ClientsScreen";

export const metadata: Metadata = { title: "이용자" };

export default function Page() {
  return <ClientsScreen />;
}
