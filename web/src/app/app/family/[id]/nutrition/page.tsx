import type { Metadata } from "next";
import { FamilyNutritionScreen } from "@/components/app/family/FamilyNutritionScreen";

export const metadata: Metadata = { title: "보호자용 · 영양" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FamilyNutritionScreen id={id} />;
}
