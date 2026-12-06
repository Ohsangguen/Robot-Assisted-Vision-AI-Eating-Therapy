import type { Metadata } from "next";
import { TodayScreen } from "@/components/app/screens/TodayScreen";

// 같은 폴더의 layout 이 정한 title.template 은 하위 폴더에만 적용되므로 여기서는 전체 제목을 적는다.
export const metadata: Metadata = { title: { absolute: "오늘 · 보호자 웹 | Mealo" } };

export default function TodayPage() {
  return <TodayScreen />;
}
