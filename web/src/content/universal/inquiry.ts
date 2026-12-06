import type { InquiryContent } from "@/components/mealo/sections/InquirySection";
import { SHOT } from "../shots";

export const inquiry: InquiryContent = {
  title: "우리 기관 식탁에 Mealo를 올려 보세요",
  lede: "폰 한 대와 Mealo 한 대면 시작할 수 있습니다.",
  fieldLabel: "이메일",
  submitLabel: "도입 문의 이어서 쓰기",
  errorText: "이메일 주소를 다시 확인해 주세요.",
  note: "다음 화면에서 기관 정보를 적으면 메일 앱이 열립니다. 이 사이트는 입력한 내용을 서버에 저장하지 않습니다.",
  robot: { eyes: "happy", eyeColor: "#e4ff8b", led: ["#e4ff8b", "#ffc671"], img: SHOT.hero },
};
