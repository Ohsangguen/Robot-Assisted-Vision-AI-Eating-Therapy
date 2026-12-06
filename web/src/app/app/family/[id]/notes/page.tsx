import type { Metadata } from "next";
import { FamilyNotesScreen } from "@/components/app/family/FamilyReportScreen";

export const metadata: Metadata = { title: "보호자용 · 전하는 말" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FamilyNotesScreen id={id} />;
}
