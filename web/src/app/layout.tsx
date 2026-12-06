import type { Metadata } from "next";
import { Roboto_Mono } from "next/font/google";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import "@/components/mealo/mealo.css";

const robotoMono = Roboto_Mono({
  variable: "--font-roboto-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Mealo — 씹는 힘을 읽어 안전한 식사를 돕습니다", template: "%s | Mealo" },
  description:
    "Mealo는 카메라 영상만으로 한 입마다 저작 횟수와 씹는 힘을 읽어, 요양·재활·장애인 시설의 식사 시간을 돕는 섭식 보조 시스템입니다.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={`${robotoMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
