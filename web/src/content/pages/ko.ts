import { contactCopy, FACILITY_TYPES } from "./contact";
import { dataClosing, dataHero, dataNotice, dataPrinciples } from "./data-principles";
import { faqClosing, faqGroups, faqHero } from "./faq";
import { productBox, productHero, productPhoto } from "./product";
import { productClosing, productStart } from "./product-flow";
import type { PagesContent } from "./types";

/** Korean pages: the copy files next to this one plus the strings that used to sit in the route files. */
export const pagesKo: PagesContent = {
  product: {
    meta: {
      title: "제품",
      description: "식탁 위의 바퀴 달린 친구 Mealo. 폰 한 대와 Mealo 한 대로 시작합니다. 구성품과 시작하는 세 단계를 소개합니다.",
    },
    hero: productHero,
    heroArtTitle: "낮고 넓적한 검은 몸체와 큰 바퀴 두 개, 그 위에 푸른 두 눈이 보이는 폰을 올린 Mealo",
    photo: productPhoto,
    box: productBox,
    start: productStart,
    closing: productClosing,
    closingSecondary: { label: "자주 묻는 질문", href: "/faq" },
  },
  contact: {
    meta: {
      title: "도입 문의",
      description: "요양·재활·특수학교·장애인 시설의 식사 시간에 Mealo를 도입하고 싶다면 기관 정보를 적어 메일로 보내 주세요.",
    },
    copy: contactCopy,
    facilityTypes: FACILITY_TYPES,
    mail: {
      subjectPrefix: "[Mealo 도입 문의]",
      intro: "Mealo 도입 문의드립니다.",
      org: "기관명",
      type: "기관 유형",
      count: "대상자 수",
      name: "담당자",
      replyTo: "회신 이메일",
      message: "문의 내용",
      noType: "미선택",
      noCount: "미기재",
      noMessage: "(내용 없음)",
    },
  },
  faq: {
    meta: {
      title: "자주 묻는 질문",
      description: "Mealo의 제품, 측정과 안내, 데이터, 도입에 대해 기관에서 자주 묻는 질문과 답을 모았습니다.",
    },
    hero: faqHero,
    tocLabel: "질문 묶음",
    groups: faqGroups,
    closing: faqClosing,
    closingSecondary: { label: "제품 보기", href: "/product" },
  },
  data: {
    meta: {
      title: "데이터 원칙",
      description: "Mealo는 영상을 저장하지 않고, 기록에는 식별 번호만 씁니다. 기록을 다루는 네 가지 원칙을 소개합니다.",
    },
    hero: dataHero,
    principles: dataPrinciples,
    notice: dataNotice,
    closing: dataClosing,
    closingSecondary: { label: "보호자 웹 열기", href: "/app" },
  },
};
