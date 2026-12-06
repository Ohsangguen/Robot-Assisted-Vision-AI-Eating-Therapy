import type { Metadata } from "next";
import { FamilyPickScreen } from "@/components/app/family/FamilyPickScreen";

export const metadata: Metadata = { title: "보호자용" };

export default async function Page({ searchParams }: { searchParams: Promise<{ pick?: string | string[] }> }) {
  const { pick } = await searchParams;
  return <FamilyPickScreen pick={pick !== undefined} />;
}
