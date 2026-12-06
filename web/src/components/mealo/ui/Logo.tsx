import type { SVGProps } from "react";

type MarkProps = SVGProps<SVGSVGElement> & { size?: number; mono?: string };

const hex = (cx: number, cy: number, r: number): string =>
  [-90, -30, 30, 90, 150, 210]
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
    })
    .join(" ");

/** Mealo mark: two interlocked hexagons (blue + orange) with a dot. Pass `mono` for a single-colour version. */
export function MealoMark({ size = 28, mono, ...rest }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" {...rest}>
      <polygon points={hex(25, 25, 18)} stroke={mono ?? "#1b3c9b"} strokeWidth={5.5} strokeLinejoin="round" />
      <polygon points={hex(39, 39, 18)} stroke={mono ?? "#f08a24"} strokeWidth={5.5} strokeLinejoin="round" />
      <circle cx={32} cy={32} r={3.6} fill={mono ?? "#0b1a3d"} />
    </svg>
  );
}

type LogoProps = { size?: number; mono?: string; color?: string; className?: string };

/** Mark + "Mealo" wordmark. */
export function MealoLogo({ size = 28, mono, color, className }: LogoProps) {
  return (
    <span className={className} style={{ display: "inline-flex", alignItems: "center", gap: size * 0.28 }}>
      <MealoMark size={size} mono={mono} />
      <span
        style={{
          fontSize: size * 0.86,
          fontWeight: 800,
          letterSpacing: "-0.035em",
          lineHeight: 1,
          color: color ?? mono ?? "#0b2a6b",
        }}
      >
        Mealo
      </span>
    </span>
  );
}
