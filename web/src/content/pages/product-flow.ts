import type { CardItem } from "@/components/mealo/page/Cards";

export const productStart = {
  title: "시작은 세 단계",
  lede: "따로 배울 것이 없습니다.",
  steps: [
    { title: "올려 둔다", text: "식탁 위 Mealo에 폰을 올리고, 오늘 함께할 분을 고릅니다." },
    { title: "평소처럼 먹는다", text: "씹을 때마다 함께 세고, 다 씹으면 “충분히 씹었어요” 하고 칭찬합니다." },
    { title: "기록을 본다", text: "식사가 끝나면 보호자 웹에 한 입 단위 기록이 남아 있습니다." },
  ] satisfies CardItem[],
};

export const productClosing = {
  title: "우리 기관 식탁에\n올려 보고 싶다면",
  body: "식사 환경을 듣고, 맞는 방식을 함께 찾습니다.",
};
