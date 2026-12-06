import type { Metadata } from "next";
import { ReportScreen } from "@/components/app/screens/ReportScreen";

export const metadata: Metadata = { title: "리포트" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ weeks?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const { weeks } = await searchParams;
  return <ReportScreen id={id} weeks={weeks === "2" ? 2 : 4} />;
}
