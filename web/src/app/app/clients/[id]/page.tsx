import type { Metadata } from "next";
import { ClientScreen } from "@/components/app/screens/ClientScreen";

export const metadata: Metadata = { title: "이용자" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ClientScreen id={id} />;
}
