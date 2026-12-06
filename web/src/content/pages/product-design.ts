import type { Locale } from "../locale";
import { VIDEO } from "../media";
import { SHOT, type Shot } from "../shots";

type VideoRef = { src: string; poster: string };

export type ProductDesign = {
  explore: { title: string; lede: string; frameTitle: string; posterAlt: string; loading: string };
  views: { title: string; lede: string; items: { shot: Shot; caption: string; alt: string }[] };
  spec: { title: string; lede: string; rows: { label: string; value: string }[]; note: string };
  drafts: { title: string; lede: string; items: { video: VideoRef; ratio: string; title: string; text: string }[]; note: string };
};

const VIEW_SHOTS = [SHOT.front, SHOT.side, SHOT.back, SHOT.top, SHOT.docking, SHOT.inside, SHOT.faceCloseUp, SHOT.lightBar];
const DRAFT_CLIPS = [
  { video: VIDEO.draftGuideFlow, ratio: "1688 / 390" },
  { video: VIDEO.draftCount2, ratio: "1900 / 586" },
  { video: VIDEO.draftCount4, ratio: "1900 / 586" },
];

const zip = <A, B>(a: A[], b: B[]) => a.map((x, i) => ({ ...x, ...b[i] }));

/** The confirmed design (owner's 3D mock-up and notes, 2026-11-24). Values are prototype-stage and may change. */
export const PRODUCT_DESIGN: Record<Locale, ProductDesign> = {
  ko: {
    explore: {
      title: "3D로 돌려 보기",
      lede: "확정한 겉모습입니다. 끌어서 돌리고, 표정과 보는 각도를 바꿔 보세요.",
      frameTitle: "Mealo 3D 모형",
      posterAlt: "검은 몸체에 큰 바퀴 두 개, 푸른 두 눈이 뜬 휴대폰을 얹은 Mealo",
      loading: "3D 모형을 불러오는 중",
    },
    views: {
      title: "여러 방향에서",
      lede: "낮고 넓적한 몸통, 큰 바퀴 두 개, 그 위에 휴대폰.",
      items: zip(
        VIEW_SHOTS.map((shot) => ({ shot })),
        [
          { caption: "정면", alt: "정면에서 본 Mealo. 몸통 앞쪽에 파랑에서 보라로 이어지는 빛 띠가 있습니다." },
          { caption: "옆면", alt: "옆에서 본 Mealo. 큰 바퀴가 몸통을 가립니다." },
          { caption: "뒷면", alt: "뒤에서 본 Mealo. 휴대폰 뒤를 거치부가 받치고 있습니다." },
          { caption: "위에서", alt: "위에서 내려다본 Mealo" },
          { caption: "휴대폰을 얹은 모습", alt: "휴대폰이 거치부에 얹혀 위쪽 집게로 고정된 모습" },
          { caption: "내부 (검토 중)", alt: "몸체를 반투명하게 해서 모터, 배터리, 보드 자리를 보여 주는 그림" },
          { caption: "화면", alt: "검정 화면에 웃는 푸른 눈과 “잘했어요” 글자가 보이는 휴대폰" },
          { caption: "빛 띠", alt: "몸통 앞쪽의 빛 띠를 가까이에서 본 모습" },
        ],
      ),
    },
    spec: {
      title: "크기와 사양",
      lede: "시제품 설계 단계의 값입니다.",
      rows: [
        { label: "몸통", value: "길이 150 × 깊이 96 × 높이 74 mm, 낮고 넓적한 형" },
        { label: "바퀴", value: "지름 84 mm, 2개" },
        { label: "전체 크기", value: "폭 220 × 높이 182 mm (아이폰 14를 얹었을 때)" },
        { label: "목 움직임", value: "좌우 ±60°, 위아래 ±25°" },
        { label: "휴대폰 거치", value: "자석 + 아래 턱 + 자동 집게, 무선 충전" },
        { label: "배터리", value: "21700 셀 4개, USB-C 고속 충전" },
        { label: "받침", value: "앞뒤 받침 볼 2개" },
        { label: "화면", value: "검정 바탕에 푸른 두 눈" },
      ],
      note: "치수와 사양은 시제품 설계 단계의 값이며 바뀔 수 있습니다. 내부 부품 배치는 확정한 디자인에 맞춰 다시 검토하고 있습니다.",
    },
    drafts: {
      title: "화면 안내 시안",
      lede: "먹는 분이 보는 화면을 어떻게 그릴지 다듬고 있습니다. 아래는 흰 바탕으로 그려 본 시안이며, 확정한 화면은 검정 바탕에 푸른 눈입니다.",
      items: zip(DRAFT_CLIPS, [
        { title: "씹기를 멈췄을 때", text: "단계별로 조금씩 더 분명하게 알려 주는 흐름입니다. 두 가지 시안을 나란히 놓았습니다." },
        { title: "많은 횟수를 보여 주는 여섯 가지", text: "23번, 44번처럼 큰 횟수를 막대, 숟가락, 밥알, 숫자로 보여 주는 방식입니다." },
        { title: "같은 여섯 가지, 다른 얼굴", text: "머리 모양 시안에 같은 표시를 얹어 본 것입니다." },
      ]),
      note: "시안이며 실제 화면은 달라질 수 있습니다. 음식과 횟수는 예시입니다.",
    },
  },
  en: {
    explore: {
      title: "Explore in 3D",
      lede: "This is the confirmed exterior. Drag to rotate, and try different faces and angles.",
      frameTitle: "Mealo 3D model",
      posterAlt: "Mealo: a black body on two large wheels holding a phone that shows two blue eyes",
      loading: "Loading the 3D model",
    },
    views: {
      title: "From every side",
      lede: "A low, wide body, two large wheels, and a phone on top.",
      items: zip(
        VIEW_SHOTS.map((shot) => ({ shot })),
        [
          { caption: "Front", alt: "Mealo from the front, with a blue-to-violet light bar on the body" },
          { caption: "Side", alt: "Mealo from the side; the large wheel covers the body" },
          { caption: "Back", alt: "Mealo from behind; the mount holds the back of the phone" },
          { caption: "Top", alt: "Mealo seen from above" },
          { caption: "Phone docked", alt: "A phone seated in the mount, held by the top clamp" },
          { caption: "Inside (under review)", alt: "A see-through view showing where the motors, battery cells and boards sit" },
          { caption: "Screen", alt: "The phone's black screen showing smiling blue eyes and a short Korean praise line" },
          { caption: "Light bar", alt: "Close-up of the light bar on the front of the body" },
        ],
      ),
    },
    spec: {
      title: "Size and specs",
      lede: "Values from the prototype design stage.",
      rows: [
        { label: "Body", value: "150 long × 96 deep × 74 mm high; low and wide" },
        { label: "Wheels", value: "84 mm diameter, two" },
        { label: "Overall", value: "220 wide × 182 mm high (with an iPhone 14 on it)" },
        { label: "Neck", value: "Pan ±60°, tilt ±25°" },
        { label: "Phone mount", value: "Magnet + lower lip + automatic clamp, wireless charging" },
        { label: "Battery", value: "Four 21700 cells, USB-C fast charging" },
        { label: "Support", value: "Two support balls, front and back" },
        { label: "Screen", value: "Two blue eyes on a black background" },
      ],
      note: "Dimensions and specs are prototype-stage values and may change. The internal layout is being reviewed again against the confirmed design.",
    },
    drafts: {
      title: "Guidance screen drafts",
      lede: "We are still refining what the eater sees. These are drafts drawn on a light background; the confirmed screen is blue eyes on black. On-screen text is Korean.",
      items: zip(DRAFT_CLIPS, [
        { title: "When chewing stops", text: "A flow that prompts a little more clearly at each step. Two drafts side by side." },
        { title: "Six ways to show a large count", text: "Showing counts like 23 or 44 as a bar, a spoon, rice grains or a number." },
        { title: "The same six, another face", text: "The same displays on the head-shaped draft." },
      ]),
      note: "These are drafts; the real screen may differ. Foods and counts are examples.",
    },
  },
};
