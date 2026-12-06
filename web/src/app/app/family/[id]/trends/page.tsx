import type { Metadata } from "next";
import { FamilyTrendsScreen } from "@/components/app/family/FamilyTrendsScreen";

export const metadata: Metadata = { title: "보호자용 · 추이" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FamilyTrendsScreen id={id} />;
}
