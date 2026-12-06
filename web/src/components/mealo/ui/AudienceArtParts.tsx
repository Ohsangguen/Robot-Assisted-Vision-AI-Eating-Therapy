import type { ReactNode } from "react";

export const INK = "#2e2a28";
export const WARM = "#f2b655";
export const STEEL = "#8b94a3";

/** The tile accent (currentColor) mixed towards white: an opaque light tone that follows the theme. */
export const tint = (pct: number) => `color-mix(in srgb, currentColor ${pct}%, #fff)`;

type Pt = [number, number];

/** Round badge behind every drawing. Figures are cut by its lower half and may rise above its top. */
export function Frame({ id, hover, children }: { id: string; hover?: boolean; children: ReactNode }) {
  return (
    <>
      <defs>
        <clipPath id={id}>
          <path d="M4 -6 H96 V52 A46 46 0 0 1 4 52 Z" />
        </clipPath>
      </defs>
      <circle cx="50" cy="52" r="46" fill={hover ? "#fff" : "currentColor"} opacity={hover ? 0.95 : 0.13} />
      <g clipPath={`url(#${id})`}>{children}</g>
    </>
  );
}

export function Table({ y = 87 }: { y?: number }) {
  return <rect x="0" y={y} width="100" height={100 - y} style={{ fill: tint(26) }} />;
}

type FaceProps = {
  cx: number;
  cy: number;
  r: number;
  skin: string;
  /** drawn over the head, under the features */
  hair?: ReactNode;
  happy?: boolean;
  mouth?: "smile" | "open" | "chew" | "none";
  /** a cheek full of food */
  bulge?: "l" | "r" | "both";
};

export function Face({ cx, cy, r, skin, hair, happy, mouth = "smile", bulge }: FaceProps) {
  const ex = r * 0.42;
  const ey = cy + r * 0.12;
  const a = r * 0.15;
  const my = cy + r * 0.55;
  const m = r * 0.22;
  const sw = Math.max(1.2, r * 0.085);
  const cheek = (side: 1 | -1) => <circle cx={cx + side * r * 0.86} cy={cy + r * 0.4} r={r * 0.4} fill={skin} />;
  return (
    <g>
      <circle cx={cx - r * 0.98} cy={cy + r * 0.14} r={r * 0.17} fill={skin} />
      <circle cx={cx + r * 0.98} cy={cy + r * 0.14} r={r * 0.17} fill={skin} />
      {bulge === "l" || bulge === "both" ? cheek(-1) : null}
      {bulge === "r" || bulge === "both" ? cheek(1) : null}
      <circle cx={cx} cy={cy} r={r} fill={skin} />
      {hair}
      <circle cx={cx - r * 0.64} cy={cy + r * 0.44} r={r * 0.17} fill="#e8826f" opacity="0.42" />
      <circle cx={cx + r * 0.64} cy={cy + r * 0.44} r={r * 0.17} fill="#e8826f" opacity="0.42" />
      {[-1, 1].map((s) =>
        happy ? (
          <path key={s} d={`M${cx + s * ex - a} ${ey + a * 0.5} Q${cx + s * ex} ${ey - a * 1.3} ${cx + s * ex + a} ${ey + a * 0.5}`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />
        ) : (
          <circle key={s} cx={cx + s * ex} cy={ey} r={r * 0.09} fill={INK} />
        ),
      )}
      {mouth === "smile" ? <path d={`M${cx - m} ${my} Q${cx} ${my + m * 1.1} ${cx + m} ${my}`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" /> : null}
      {mouth === "open" ? <path d={`M${cx - m} ${my - 0.4} Q${cx} ${my + m * 2.1} ${cx + m} ${my - 0.4} Z`} fill="#a4463e" stroke="#a4463e" strokeWidth="0.8" strokeLinejoin="round" /> : null}
      {mouth === "chew" ? <path d={`M${cx - m * 0.75} ${my - 0.3} Q${cx} ${my + m * 0.85} ${cx + m * 0.75} ${my - 0.3}`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" /> : null}
    </g>
  );
}

/** A white bowl whose rim centre is (x, y), with a mound of food. `fill` 0..1 scales the mound. */
export function Bowl({ x, y, w, fill = 1 }: { x: number; y: number; w: number; fill?: number }) {
  const h = w / 2;
  return (
    <g>
      {fill > 0 ? <path d={`M${x - w * 0.4} ${y} C${x - w * 0.3} ${y - w * 0.26 * fill} ${x + w * 0.3} ${y - w * 0.26 * fill} ${x + w * 0.4} ${y} Z`} fill={WARM} /> : null}
      <path d={`M${x - h} ${y} H${x + h} C${x + h} ${y + w * 0.36} ${x + w * 0.28} ${y + w * 0.48} ${x} ${y + w * 0.48} C${x - w * 0.28} ${y + w * 0.48} ${x - h} ${y + w * 0.36} ${x - h} ${y} Z`} fill="#fff" />
      <path d={`M${x - w * 0.4} ${y + w * 0.17} Q${x} ${y + w * 0.3} ${x + w * 0.4} ${y + w * 0.17}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
      <rect x={x - h - 1} y={y - 1.2} width={w + 2} height="2.6" rx="1.3" style={{ fill: tint(8) }} stroke="currentColor" strokeOpacity="0.28" strokeWidth="0.6" />
    </g>
  );
}

/** A spoon from the hand to its head. `grip` adds the thick built-up handle of an adaptive spoon. */
export function Spoon({ from, to, grip, food }: { from: Pt; to: Pt; grip?: boolean; food?: boolean }) {
  const deg = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI + 90;
  const mid: Pt = [from[0] + (to[0] - from[0]) * 0.5, from[1] + (to[1] - from[1]) * 0.5];
  return (
    <g>
      <path d={`M${from[0]} ${from[1]} L${to[0]} ${to[1]}`} stroke={STEEL} strokeWidth="2.2" strokeLinecap="round" />
      {grip ? <path d={`M${from[0]} ${from[1]} L${mid[0]} ${mid[1]}`} stroke={WARM} strokeWidth="5.6" strokeLinecap="round" /> : null}
      <ellipse cx={to[0]} cy={to[1]} rx="3.3" ry="4.3" transform={`rotate(${deg} ${to[0]} ${to[1]})`} fill={STEEL} />
      {food ? <ellipse cx={to[0]} cy={to[1]} rx="2.1" ry="2.9" transform={`rotate(${deg} ${to[0]} ${to[1]})`} fill={WARM} /> : null}
    </g>
  );
}

/** An arm as one rounded stroke ending in a hand. */
export function Arm({ from, to, sleeve, skin, w = 9 }: { from: Pt; to: Pt; sleeve: string; skin: string; w?: number }) {
  return (
    <g>
      <path d={`M${from[0]} ${from[1]} L${to[0]} ${to[1]}`} style={{ stroke: sleeve }} strokeWidth={w} strokeLinecap="round" />
      <circle cx={to[0]} cy={to[1]} r="4.7" fill={skin} />
    </g>
  );
}

/** The Mealo base, tiny: wheels, black body with a light bar, a phone with two eyes. (x, y) is its floor centre. */
export function MiniRobot({ x, y, s = 1, happy }: { x: number; y: number; s?: number; happy?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="-8.5" cy="-5" rx="3" ry="5" fill="#0c0d0f" />
      <ellipse cx="8.5" cy="-5" rx="3" ry="5" fill="#0c0d0f" />
      <rect x="-8" y="-10.5" width="16" height="10.5" rx="5" fill="#1d1f24" />
      <path d="M-3 -4.2 H3" stroke="#8fd6ff" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="-1.6" y="-13.5" width="3.2" height="4" fill="#15171a" />
      <g transform="rotate(-6 0 -17)">
        <rect x="-8.5" y="-22" width="17" height="10" rx="2.4" fill="#0a0b0d" />
        {happy ? (
          <path d="M-5 -16.2 Q-3.3 -18.8 -1.6 -16.2 M1.6 -16.2 Q3.3 -18.8 5 -16.2" fill="none" stroke="#ffd27a" strokeWidth="1.3" strokeLinecap="round" />
        ) : (
          <path d="M-3.3 -17 v0.01 M3.3 -17 v0.01" stroke="#8fd6ff" strokeWidth="3" strokeLinecap="round" />
        )}
      </g>
    </g>
  );
}

export function Sparkle({ x, y, s = 4, color = WARM }: { x: number; y: number; s?: number; color?: string }) {
  return <path d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z`} fill={color} />;
}
