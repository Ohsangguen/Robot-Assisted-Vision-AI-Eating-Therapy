import type { Metadata } from "next";
import { FamilyMealScreen } from "@/components/app/family/FamilyMealsScreen";

export const metadata: Metadata = { title: "보호자용 · 식사 기록" };

export default async function Page({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const { id, sessionId } = await params;
  return <FamilyMealScreen id={id} sessionId={sessionId} />;
}
