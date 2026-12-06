export const FACILITY_TYPES = [
  { slug: "care-home", label: "요양·고령 시설" },
  { slug: "rehab", label: "재활 병원·센터" },
  { slug: "special-school", label: "특수학교" },
  { slug: "disability-facility", label: "장애인 거주·주간보호 시설" },
  { slug: "other", label: "그 밖의 기관" },
] as const;

export const contactCopy = {
  eyebrow: "도입 문의",
  title: "식사 시간 이야기를\n들려주세요",
  lede: "기관 유형과 대상자 수만 적어 주셔도 됩니다. 식사 환경에 맞는 방식을 함께 찾겠습니다.",
  how: {
    title: "이 양식은 이렇게 동작합니다",
    body: "‘메일 앱으로 보내기’를 누르면 적은 내용이 담긴 메일 초안이 방문자의 메일 앱에서 열립니다. 이 사이트의 서버로는 아무것도 전송되지 않으며, 메일 앱에서 보내기를 눌러야 문의가 전달됩니다.",
  },
  direct: {
    title: "메일 주소로 직접 보내기",
    copy: "주소 복사",
    copied: "복사했습니다",
  },
  form: {
    title: "문의 내용 작성",
    org: "기관명",
    type: "기관 유형",
    typePlaceholder: "선택해 주세요",
    count: "대상자 수",
    countHint: "대략적인 인원이면 됩니다",
    name: "담당자 이름",
    email: "이메일",
    message: "문의 내용",
    messageHint: "식사 환경, 궁금한 점, 원하는 시기를 자유롭게 적어 주세요",
    submit: "메일 앱으로 보내기",
    required: "필수",
    errors: {
      org: "기관명을 적어 주세요.",
      name: "담당자 이름을 적어 주세요.",
      email: "이메일 주소를 다시 확인해 주세요.",
    },
    opened: "메일 앱을 열었습니다. 메일 앱에서 보내기를 눌러 주세요. 열리지 않았다면 아래 주소로 직접 보내 주셔도 됩니다.",
  },
};
