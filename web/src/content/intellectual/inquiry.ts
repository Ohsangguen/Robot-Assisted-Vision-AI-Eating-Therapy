import type { InquiryContent } from "@/components/mealo/sections/InquirySection";
import { SHOT } from "../shots";

export const inquiry: InquiryContent = {
  title: "우리 시설·학교의 식사 시간에 Mealo를",
  lede: "식형태와 지도 방식을 먼저 듣고, 맞는 방식을 함께 찾습니다.",
  fieldLabel: "이메일",
  submitLabel: "도입 문의 이어서 쓰기",
  errorText: "이메일 주소를 다시 확인해 주세요.",
  note: "다음 화면에서 기관 정보를 적으면 메일 앱이 열립니다. 이 사이트는 입력한 내용을 서버에 저장하지 않습니다.",
  contactType: "disability-facility",
  robot: { eyes: "wink", eyeColor: "#ffd27a", led: ["#ffc671", "#ff9f6b"], img: SHOT.hero },
};
