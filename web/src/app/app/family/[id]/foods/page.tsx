import type { Metadata } from "next";
import { FamilyFoodsScreen } from "@/components/app/family/FamilyFoodsScreen";

export const metadata: Metadata = { title: "보호자용 · 음식" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FamilyFoodsScreen id={id} />;
}
