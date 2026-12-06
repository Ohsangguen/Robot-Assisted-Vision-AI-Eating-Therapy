import type { CardItem } from "@/components/mealo/page/Cards";
import type { HeroAction } from "@/components/mealo/page/PageHero";

export const dataHero = {
  eyebrow: "데이터 원칙",
  title: "영상은 남기지 않습니다.",
  accent: "기록만 남깁니다.",
  lede: "식사하는 모습은 사적인 장면입니다. 그래서 처음부터 이렇게 만들었습니다.",
  actions: [
    { label: "도입 문의", href: "/contact", primary: true },
    { label: "자주 묻는 질문", href: "/faq" },
  ] satisfies HeroAction[],
};

export const dataPrinciples = {
  title: "네 가지 원칙",
  items: [
    { title: "영상은 저장하지 않습니다", text: "카메라 영상은 폰 안에서 바로 처리하고 저장하지 않습니다." },
    { title: "기록에는 번호만 씁니다", text: "측정 기록에는 이름이나 연락처가 없습니다. ‘M-0001’ 같은 번호로만 적힙니다." },
    { title: "이름표는 따로 보관합니다", text: "누가 몇 번인지 적힌 표는 기록과 다른 곳에, 다른 권한으로 둡니다." },
    { title: "이름을 끄면 번호로만 보입니다", text: "보호자 웹에서 ‘화면에 이름 보이기’를 끄면 모든 화면이 번호로 바뀝니다." },
  ] satisfies CardItem[],
};

export const dataNotice = {
  title: "법 준수를 확인한 것이 아닙니다",
  body: "위 원칙은 Mealo가 기록을 다루는 방식을 설명한 것입니다. 가명처리, 동의, 보관 기간, 파기는 기관과 IRB의 확인이 필요합니다. Mealo는 진단·치료 판단에 쓰는 도구가 아닙니다.",
};

export const dataClosing = {
  title: "기관의 기준에 맞춰\n함께 확인하겠습니다",
  body: "동의 절차와 보관 방식은 기관마다 다릅니다. 상담에서 함께 살펴봅니다.",
};
