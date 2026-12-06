import type { Metadata } from "next";
import { MealScreen } from "@/components/app/screens/MealScreen";

export const metadata: Metadata = { title: "식사 중" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MealScreen id={id} />;
}
