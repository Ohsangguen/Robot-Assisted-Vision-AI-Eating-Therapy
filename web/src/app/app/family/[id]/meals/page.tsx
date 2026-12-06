import type { Metadata } from "next";
import { FamilyMealsScreen } from "@/components/app/family/FamilyMealsScreen";

export const metadata: Metadata = { title: "보호자용 · 식사 기록" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FamilyMealsScreen id={id} />;
}
