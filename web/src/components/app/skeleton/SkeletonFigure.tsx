// 스켈레톤 그림(원본 live.js 의 draw). 실제 좌표가 아니라 예시 도형이다.
// 어두운 바탕 위에 올려 쓰는 색이다(식사 중 화면의 짙은 남색 무대).

export const SKELETON_W = 360;
export const SKELETON_H = 420;

export interface SkeletonPose {
  /** 턱 벌림 0~1 */
  jaw: number;
  /** 손이 입으로 0~1 */
  arm: number;
  /** 몸의 위아래 흔들림(px, 그림 좌표) */
  bob?: number;
}

export const STILL_POSE: SkeletonPose = { jaw: 0.35, arm: 0.55, bob: 0 };

const BODY = "#9db4d8";
const JOINT = "#eef4fc";
const FACE = "#f1f5fb";
const FACE_DOT = "#8da5cc";
const ACCENT = "#6fd3c1";
const SPOON = "#f5b453";
const GUIDE = "#5f779e";

type Pt = [number, number];
const r1 = (n: number): number => Math.round(n * 10) / 10;

function Bone({ a, b, color = BODY, w = 5 }: { a: Pt; b: Pt; color?: string; w?: number }) {
  return <line x1={r1(a[0])} y1={r1(a[1])} x2={r1(b[0])} y2={r1(b[1])} stroke={color} strokeWidth={w} strokeLinecap="round" />;
}

/** 스켈레톤 그림의 안쪽(<g>). viewBox 0 0 360 420 기준. */
export function SkeletonFigure({ jaw, arm, bob = 0 }: SkeletonPose) {
  const cx = SKELETON_W / 2;
  const cy = SKELETON_H * 0.34 + bob;
  const P = (x: number, y: number): Pt => [cx + x, cy + y];
  const jd = jaw * 16;
  const ring = (n: number): Pt[] =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const lower = Math.sin(a) > 0 ? jd * Math.sin(a) : 0;
      return P(Math.cos(a) * 52, Math.sin(a) * 66 + lower);
    });

  const neck = P(0, 78 + jd * 0.2);
  const shL = P(-78, 112);
  const shR = P(78, 112);
  const hipL = P(-58, 280);
  const hipR = P(58, 280);
  const elL = P(-98, 196);
  const wrL = P(-70, 268);
  const elR = P(98 - 22 * arm, 196 - 46 * arm);
  const wrR = P(70 - 46 * arm, 268 - 196 * arm);
  const outline = ring(40)
    .map((p, i) => `${i ? "L" : "M"}${r1(p[0])} ${r1(p[1])}`)
    .join(" ");
  const chin = P(0, 66 + jd);

  return (
    <g fill="none">
      <Bone a={shL} b={shR} />
      <Bone a={shL} b={hipL} />
      <Bone a={shR} b={hipR} />
      <Bone a={hipL} b={hipR} />
      <Bone a={neck} b={P(0, 112)} />
      <Bone a={shL} b={elL} />
      <Bone a={elL} b={wrL} />
      <Bone a={shR} b={elR} />
      <Bone a={elR} b={wrR} />
      {[shL, shR, elL, elR, wrL, wrR, hipL, hipR].map((p, i) => (
        <circle key={i} cx={r1(p[0])} cy={r1(p[1])} r={5} fill={JOINT} />
      ))}
      {arm > 0.15 ? <Bone a={wrR} b={[wrR[0] - 26, wrR[1] - 16]} color={SPOON} w={4} /> : null}
      <path d={`${outline} Z`} stroke={FACE} strokeWidth={2} />
      {ring(26).map((p, i) => (
        <circle key={i} cx={r1(p[0])} cy={r1(p[1])} r={2} fill={FACE_DOT} />
      ))}
      <Bone a={P(-30, -14)} b={P(-12, -14)} color={FACE} w={2.5} />
      <Bone a={P(12, -14)} b={P(30, -14)} color={FACE} w={2.5} />
      <Bone a={P(0, -6)} b={P(0, 14)} color={FACE_DOT} w={2} />
      <ellipse cx={cx} cy={r1(cy + 34 + jd * 0.5)} rx={18} ry={r1(2 + jd * 0.55)} stroke={ACCENT} strokeWidth={3} />
      <Bone a={P(0, 14)} b={chin} color={GUIDE} w={1.5} />
      <circle cx={r1(chin[0])} cy={r1(chin[1])} r={4} fill={ACCENT} />
    </g>
  );
}
