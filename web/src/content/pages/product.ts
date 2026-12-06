import type { CardItem } from "@/components/mealo/page/Cards";
import type { HeroAction } from "@/components/mealo/page/PageHero";

export const productHero = {
  eyebrow: "제품",
  title: "식탁 위의 바퀴 달린 친구,",
  accent: "Mealo",
  lede: "폰을 올려 두면 한 입 한 입 함께 봐 주고, 꼭꼭 씹도록 부드럽게 알려 줍니다.",
  actions: [
    { label: "도입 문의", href: "/contact", primary: true },
    { label: "보호자 웹 열어보기", href: "/app" },
  ] satisfies HeroAction[],
};

export const productPhoto = {
  title: "올려 두면\n준비 끝",
  imageAlt: "휴대폰이 Mealo의 거치부에 고정된 모습. 휴대폰 화면에 푸른 두 눈이 보입니다.",
  points: [
    { title: "폰 한 대와 Mealo 한 대", text: "식탁 위 가로 22cm 남짓한 자리면 충분합니다." },
    { title: "몸에 닿지 않습니다", text: "카메라 방향만 바꿉니다. 몸에 붙이는 것이 없습니다." },
    { title: "영상은 저장하지 않습니다", text: "폰 안에서 바로 처리하고, 한 입 기록만 남깁니다." },
  ],
};

export const productBox = {
  title: "상자 안에는",
  lede: "받침 하나와 앱, 그리고 보호자가 보는 화면까지 함께 옵니다.",
  items: [
    { label: "받침", title: "Mealo 베이스", text: "폰을 올려 두는 바퀴 달린 받침. 자석과 집게로 폰을 잡고, 먹는 사람 쪽으로 카메라를 맞춥니다." },
    { label: "폰 앱", title: "측정 앱", text: "씹는 횟수와 힘을 읽고, 화면 속 친구가 꼭꼭 씹도록 알려 줍니다." },
    { label: "보호자 화면", title: "보호자 웹", text: "여러 분의 식사를 한 화면에서 보고, 살펴볼 분을 먼저 알려 줍니다." },
    { label: "기록", title: "리포트", text: "쌓인 한 입 기록을 기간별로 한 장에 정리합니다." },
  ] satisfies CardItem[],
};
