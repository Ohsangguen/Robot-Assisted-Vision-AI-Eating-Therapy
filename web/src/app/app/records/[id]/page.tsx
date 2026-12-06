import type { Metadata } from "next";
import { RecordScreen } from "@/components/app/screens/RecordScreen";

export const metadata: Metadata = { title: "식사 기록" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecordScreen id={id} />;
}
