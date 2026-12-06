import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { clamp } from "@/lib/mealo/core";
import { levelOf, type Level } from "@/lib/mealo/derive";

export type ChipTone = "neutral" | "demo" | "good" | "warn" | "caution" | "info" | "primary";
export type ChipProps = { tone?: ChipTone; className?: string; children: ReactNode };

/** 작은 꼬리표. demo = '가상 데이터', good = '식사 마침', caution = 주의(호박색), info = 가상이 아닌 출처 등. */
export function Chip({ tone = "neutral", className, children }: ChipProps) {
  return <span className={cn("app-chip", tone !== "neutral" && `app-chip--${tone}`, className)}>{children}</span>;
}

export type CardProps = {
  /** 카드 제목(h2). 없으면 머리줄을 그리지 않는다. */
  title?: ReactNode;
  /** 제목 옆 작은 설명 */
  hint?: ReactNode;
  /** 머리줄 오른쪽 끝(버튼 등) */
  action?: ReactNode;
  tone?: "default" | "navy" | "flat";
  /** true 면 안쪽 여백 없이 표가 테두리까지 닿는다(표를 담는 카드) */
  flush?: boolean;
  as?: "section" | "div" | "article";
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
};

export function Card({ title, hint, action, tone = "default", flush, as: Tag = "section", className, style, children }: CardProps) {
  return (
    <Tag className={cn("app-card", tone !== "default" && `app-card--${tone}`, flush && "app-card--flush", className)} style={style}>
      {title || action ? (
        <div className="app-card__head">
          {title ? <h2 className="app-card__title">{title}</h2> : null}
          {hint ? <span className="app-card__hint">{hint}</span> : null}
          {action ? <div className="app-card__action">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </Tag>
  );
}

export type StatProps = {
  label: string;
  value: ReactNode;
  unit?: string;
  desc?: ReactNode;
  /** true 면 카드 없이 숫자만 */
  bare?: boolean;
  tone?: CardProps["tone"];
  className?: string;
};

/** 요약 숫자 한 칸(원본의 kpi). */
export function Stat({ label, value, unit, desc, bare, tone, className }: StatProps) {
  const body = (
    <div className="app-stat">
      <span className="app-stat__label">{label}</span>
      <span className="app-stat__value">
        {value}
        {unit ? <small>{unit}</small> : null}
      </span>
      {desc ? <span className="app-stat__desc">{desc}</span> : null}
    </div>
  );
  if (bare) return <div className={className}>{body}</div>;
  return (
    <Card as="div" tone={tone} className={className}>
      {body}
    </Card>
  );
}

export type MeterProps = {
  /** 0~1 */
  value: number;
  /** 색 단계. 안 주면 값으로 정한다(50% 미만 low, 75% 미만 warn). */
  level?: Level;
  /** 읽어 줄 이름. 주면 role="meter" 가 붙는다. 옆에 숫자 글자가 있으면 생략. */
  label?: string;
  className?: string;
};

/** 얇은 가로 막대(원본의 bar). */
export function Meter({ value, level, label, className }: MeterProps) {
  const lv = level ?? levelOf(value);
  const w = Math.round(clamp(value, 0, 1) * 100);
  const cls = cn("app-meter", lv !== "ok" && `app-meter--${lv}`, className);
  const fill = <i style={{ width: `${w}%` }} />;
  if (!label)
    return (
      <span className={cls} aria-hidden="true">
        {fill}
      </span>
    );
  return (
    <span className={cls} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={w}>
      {fill}
    </span>
  );
}

export type NoteProps = { tone?: "accent" | "info"; className?: string; children: ReactNode };

/** 왼쪽에 색 띠가 있는 안내 상자. */
export function Note({ tone = "accent", className, children }: NoteProps) {
  return <div className={cn("app-note", tone === "info" && "app-note--info", className)}>{children}</div>;
}

export type EmptyStateProps = { children: ReactNode; action?: ReactNode; className?: string };

/** 비어 있을 때의 안내("아직 기록이 없어요" 등). */
export function EmptyState({ children, action, className }: EmptyStateProps) {
  return (
    <div className={cn("app-empty", className)}>
      <p>{children}</p>
      {action}
    </div>
  );
}

/** 마운트 전에 자리를 잡아 두는 빈 상자. */
export function Skeleton({ height = 180, className }: { height?: number; className?: string }) {
  return <div className={cn("app-skeleton", className)} style={{ minHeight: height }} aria-hidden="true" />;
}

export type LegendItem = { name: string; color: string };

export function Legend({ items, className }: { items: LegendItem[]; className?: string }) {
  return (
    <div className={cn("app-legend", className)}>
      {items.map((it) => (
        <span key={it.name}>
          <i style={{ background: it.color }} />
          {it.name}
        </span>
      ))}
    </div>
  );
}
