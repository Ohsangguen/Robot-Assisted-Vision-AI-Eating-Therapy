import { cn } from "@/lib/utils";
import { clamp } from "@/lib/mealo/core";
import { BITE_STATUS_LABEL, biteStatus, type BiteStatus, type Level } from "@/lib/mealo/derive";
import type { Bite } from "@/lib/mealo/types";
import { Legend, Meter } from "./basics";

// ---------------------------------------------------------------- BarRows
export type BarRow = { name: string; /** 0~1 */ value: number; /** 오른쪽에 적을 글자("180 / 210 g" 등) */ text: string; level?: Level };

/** 이름 · 가로 막대 · 값 글자가 한 줄씩(원본의 U.hbars). 먹은 양/차린 양, 음식 종류별 먹은 양 등. */
export function BarRows({ rows, className }: { rows: BarRow[]; className?: string }) {
  return (
    <ul className={cn("app-list app-stack app-stack--tight", className)}>
      {rows.map((r) => (
        <li key={r.name} className="app-bar-row">
          <span className="app-bar-row__name">{r.name}</span>
          <Meter value={r.value} level={r.level} />
          <span className="app-bar-row__text">{r.text}</span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- BiteBars
export const BITE_COLOR: Record<BiteStatus, string> = {
  ok: "var(--bite-ok)",
  early: "var(--bite-early)",
  cram: "var(--bite-cram)",
  sip: "var(--bite-sip)",
};
const BITE_ORDER: BiteStatus[] = ["ok", "early", "cram", "sip"];

export type BiteBarsProps = { bites: Bite[]; /** 범례 표시(기본 true) */ legend?: boolean; className?: string };

/** 한 입씩 보기: 막대 높이 = 기준에 견준 저작 횟수(최대 1.2배), 색 = 한 입 상태. 점선이 기준. */
export function BiteBars({ bites, legend = true, className }: BiteBarsProps) {
  const W = 900;
  const H = 120;
  const n = bites.length;
  const slot = (W - 20) / Math.max(1, n);
  const bw = Math.max(3, Math.min(16, slot - 2));
  const line = H - 18 - (H - 30) / 1.2;
  const counts = BITE_ORDER.map((k) => ({ k, c: bites.filter((b) => biteStatus(b) === k).length }));
  const alt = `한 입마다의 저작 횟수. 모두 ${n}입: ${counts.map((x) => `${BITE_STATUS_LABEL[x.k]} ${x.c}입`).join(", ")}.`;
  return (
    <figure className={cn("app-chart", className)} style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={alt}>
        <line x1={10} x2={W - 10} y1={line} y2={line} stroke="var(--chart-text)" strokeDasharray="4 4" opacity={0.6} />
        <text x={W - 12} y={line - 5} fontSize={10} fill="var(--chart-text)" textAnchor="end">
          기준
        </text>
        {bites.map((b, i) => {
          const v = b.target ? Math.min(1.2, b.chews / b.target) : 0.3;
          const hh = Math.max(4, (v * (H - 30)) / 1.2);
          return (
            <rect key={i} x={10 + i * slot} y={H - 18 - hh} width={bw} height={hh} rx={2} fill={BITE_COLOR[biteStatus(b)]}>
              <title>{`${i + 1}번째 입 · ${b.food} · ${b.chews}회${b.target ? ` / 기준 ${b.target}회` : ""} · ${BITE_STATUS_LABEL[biteStatus(b)]}`}</title>
            </rect>
          );
        })}
        <text x={10} y={H - 3} fontSize={10} fill="var(--chart-text)">
          식사 시작
        </text>
        <text x={W - 10} y={H - 3} fontSize={10} fill="var(--chart-text)" textAnchor="end">
          끝
        </text>
      </svg>
      {legend ? <Legend items={BITE_ORDER.map((k) => ({ name: BITE_STATUS_LABEL[k], color: BITE_COLOR[k] }))} /> : null}
    </figure>
  );
}

// ---------------------------------------------------------------- Ring
export type RingProps = {
  /** 0~1 */
  value: number;
  /** 가운데 큰 글자("12", "86%") */
  text: string;
  /** 큰 고리에서 글자 아래 한 줄("/ 18번") */
  sub?: string;
  size?: "lg" | "sm";
  color?: string;
  /** 읽어 줄 글. 기본은 `${text} ${sub}` */
  label?: string;
  className?: string;
};

/** 둥근 진행 고리(식사 중 화면의 저작 고리, 작은 요약 고리). */
export function Ring({ value, text, sub, size = "sm", color = "var(--app-primary)", label, className }: RingProps) {
  const big = size === "lg";
  const S = big ? 190 : 84;
  const r = S / 2 - (big ? 14 : 8);
  const c = 2 * Math.PI * r;
  const w = big ? 16 : 9;
  return (
    <svg viewBox={`0 0 ${S} ${S}`} width={S} height={S} role="img" aria-label={label ?? `${text} ${sub ?? ""}`.trim()} className={cn("app-ring", className)}>
      <circle cx={S / 2} cy={S / 2} r={r} fill="none" stroke="var(--chart-track)" strokeWidth={w} />
      <circle
        cx={S / 2}
        cy={S / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={w}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - clamp(value, 0, 1))}
        transform={`rotate(-90 ${S / 2} ${S / 2})`}
      />
      <text x="50%" y={big ? "50%" : "54%"} textAnchor="middle" fontSize={big ? 46 : 20} fontWeight={500} fill="currentColor">
        {text}
      </text>
      {sub ? (
        <text x="50%" y="66%" textAnchor="middle" fontSize={15} fill="var(--chart-text)">
          {sub}
        </text>
      ) : null}
    </svg>
  );
}
