import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/app/AppShell";
import { SkinSwitch } from "@/components/app/SkinSwitch";
import "@/components/app/app.css";

export const metadata: Metadata = {
  title: { default: "보호자 웹", template: "%s · 보호자 웹 | Mealo" },
  description: "Mealo 보호자 웹: 오늘 식사, 이용자별 씹는 모습, 식단표, 기록, 리포트. 화면의 데이터는 모두 가상 데이터입니다.",
  robots: { index: false, follow: false },
  // installable on a phone ("홈 화면에 추가"): opens without the browser's bars
  manifest: "/app.webmanifest",
  appleWebApp: { capable: true, title: "Mealo", statusBarStyle: "default" },
  icons: { apple: "/app-icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b2a6b" };

export default function AppLayout({ children }: { children: ReactNode }) {
  // the app server on the owner's PC (scripts/server/serve.mjs): real data from its database, no demo data (src/lib/mealo/data.ts)
  const real = process.env.MEALO_SERVER === "1";
  return (
    <>
      {real ? <script dangerouslySetInnerHTML={{ __html: "window.__MEALO_DB=true" }} /> : null}
      <AppShell>{children}</AppShell>
      <SkinSwitch />
    </>
  );
}
