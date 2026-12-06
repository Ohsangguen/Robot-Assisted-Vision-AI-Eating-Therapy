import type { Metadata } from "next";
import { MenuScreen } from "@/components/app/screens/MenuScreen";

export const metadata: Metadata = { title: "식단표" };

export default function Page() {
  return <MenuScreen />;
}
