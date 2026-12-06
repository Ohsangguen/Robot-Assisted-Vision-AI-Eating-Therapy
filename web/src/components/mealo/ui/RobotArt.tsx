import { useId, type SVGProps } from "react";

export type RobotEyes = "open" | "happy" | "wink" | "sleepy" | "wide";

type Props = Omit<SVGProps<SVGSVGElement>, "width" | "height"> & {
  /** rendered width in px; height follows the 400:360 viewBox */
  size?: number;
  eyes?: RobotEyes;
  /** colour of the phone-screen eyes */
  eyeColor?: string;
  /** [from, to] colours of the light bar on the body */
  led?: [string, string];
  /** draw the soft floor shadow */
  shadow?: boolean;
  title?: string;
};

/** A theme can recolour the drawing with --robot-eye / --robot-led-a / --robot-led-b; the props are the fallback. */
function Eye({ kind, cx, color: given }: { kind: RobotEyes; cx: number; color: string }) {
  const cy = 121;
  const color = `var(--robot-eye, ${given})`;
  if (kind === "happy") return <path d={`M${cx - 12} ${cy + 5} Q${cx} ${cy - 15} ${cx + 12} ${cy + 5}`} fill="none" style={{ stroke: color }} strokeWidth={6.5} strokeLinecap="round" />;
  if (kind === "sleepy") return <path d={`M${cx - 11} ${cy - 3} H${cx + 11} Q${cx + 11} ${cy + 10} ${cx} ${cy + 10} Q${cx - 11} ${cy + 10} ${cx - 11} ${cy - 3} Z`} style={{ fill: color }} />;
  if (kind === "wide") return <ellipse cx={cx} cy={cy} rx={12} ry={17.5} style={{ fill: color }} />;
  return <ellipse cx={cx} cy={cy} rx={10} ry={15} style={{ fill: color }} />;
}

/**
 * Vector drawing of the confirmed Mealo design, front view at about 1.36 px per mm: a low, wide black body (150 x 74 mm) between two
 * large wheels (Ø84), a light bar left of centre, a support ball under the body, and a phone lying level in a mount with a top clamp
 * and two lower lips, showing two oval eyes on a black screen. For small slots; prefer the renders in SHOT where there is room.
 */
export function RobotArt({ size = 320, eyes = "open", eyeColor = "#4fc8ff", led = ["#2f9bff", "#f07bff"], shadow = true, title, ...rest }: Props) {
  const id = useId().replace(/:/g, "");
  const right: RobotEyes = eyes === "wink" ? "happy" : eyes;
  const left: RobotEyes = eyes === "wink" ? "open" : eyes;
  return (
    <svg width={size} height={(size * 360) / 400} viewBox="0 0 400 360" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} {...rest}>
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b3f48" />
          <stop offset="0.3" stopColor="#1d2026" />
          <stop offset="1" stopColor="#0a0b0e" />
        </linearGradient>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2c32" />
          <stop offset="1" stopColor="#060607" />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={{ stopColor: `var(--robot-led-a, ${led[0]})` }} />
          <stop offset="1" style={{ stopColor: `var(--robot-led-b, ${led[1]})` }} />
        </linearGradient>
        <filter id={`${id}g`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id={`${id}f`} x="-20%" y="-100%" width="140%" height="300%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>

      {shadow ? <ellipse cx="200" cy="326" rx="158" ry="12" fill="#000" opacity="0.28" filter={`url(#${id}f)`} /> : null}

      <circle cx="200" cy="318" r="5" fill="#c4ccd8" />
      <rect x="50" y="208" width="42" height="115" rx="19" fill={`url(#${id}w)`} />
      <rect x="308" y="208" width="42" height="115" rx="19" fill={`url(#${id}w)`} />
      <rect x="90" y="226" width="12" height="78" rx="3" fill="#040405" />
      <rect x="298" y="226" width="12" height="78" rx="3" fill="#040405" />

      <rect x="98" y="214" width="204" height="102" rx="34" fill={`url(#${id}b)`} />
      <path d="M128 222 Q200 212 272 222" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="4" strokeLinecap="round" />
      <path d="M112 272 H288" stroke="#000" strokeOpacity="0.5" strokeWidth="1" />
      <path d="M131 272 H203" stroke={`url(#${id}l)`} strokeWidth="13" strokeLinecap="round" opacity="0.5" filter={`url(#${id}g)`} />
      <path d="M131 272 H203" stroke={`url(#${id}l)`} strokeWidth="6.5" strokeLinecap="round" />
      <path d="M156 289 H194" stroke="#050506" strokeWidth="4" strokeLinecap="round" />

      <ellipse cx="200" cy="214" rx="42" ry="5" fill="#101216" />
      <rect x="178" y="186" width="44" height="28" rx="9" fill="#15171b" />
      <rect x="177" y="170" width="46" height="22" rx="4" fill="#1b1e23" />

      <rect x="186" y="62" width="28" height="12" rx="3" fill="#1b1e23" />
      <rect x="100" y="72" width="200" height="98" rx="15" fill="#06070a" stroke="#aeb5c0" strokeWidth="2.5" />
      <rect x="105" y="77" width="190" height="88" rx="11" fill="#04060b" />
      <rect x="161" y="166" width="18" height="8" rx="2" fill="#1b1e23" />
      <rect x="221" y="166" width="18" height="8" rx="2" fill="#1b1e23" />
      <g opacity="0.5" filter={`url(#${id}g)`}>
        <Eye kind={left} cx={169} color={eyeColor} />
        <Eye kind={right} cx={231} color={eyeColor} />
      </g>
      <Eye kind={left} cx={169} color={eyeColor} />
      <Eye kind={right} cx={231} color={eyeColor} />
    </svg>
  );
}
