import type { Metadata } from "next";
import { FamilyReportScreen } from "@/components/app/family/FamilyReportScreen";

export const metadata: Metadata = { title: "보호자용 · 리포트" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ weeks?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const { weeks } = await searchParams;
  return <FamilyReportScreen id={id} weeks={weeks === "2" ? 2 : 4} />;
}
