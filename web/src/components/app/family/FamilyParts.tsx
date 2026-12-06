"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FAMILY_PERIODS, type FamilyPeriod } from "@/lib/mealo/derive";
import type { Compare, Tone } from "@/lib/mealo/insight-trends";
import { Segmented } from "../ui";

/** 숫자가 나오는 보호자용 화면마다 붙이는 주석. */
export const CHEW_NOTE = "씹은 정도 = 음식별 기준 횟수에 견준 실제 저작 횟수예요. 기준은 건강한 성인의 평균이며 안전 기준으로 검증된 값이 아니에요.";
export const NUTRITION_NOTE = "열량·단백질은 차린 음식의 영양값에 먹은 비율을 곱한 어림값이에요. 먹은 양은 한 입 수와 관리사가 확인한 양으로 어림한 것이어서 실제와 다를 수 있어요.";

/** 기간 고르기(1주 · 2주 · 4주 · 전체). */
export function PeriodPicker({ value, onChange }: { value: FamilyPeriod; onChange: (v: FamilyPeriod) => void }) {
  return (
    <div className="app-row app-fam-period">
      <span className="app-small app-muted">기간</span>
      <Segmented label="기간" options={FAMILY_PERIODS} value={value} onChange={onChange} />
    </div>
  );
}

export type Num = { label: string; value: ReactNode; unit?: string; desc?: ReactNode };

/** 작은 숫자 칸 묶음(폰 2칸, 넓으면 3칸). 문장 아래에 둔다. */
export function NumGrid({ items, className }: { items: Num[]; className?: string }) {
  return (
    <dl className={cn("app-fam-nums", className)}>
      {items.map((n) => (
        <div key={n.label}>
          <dt className="app-stat__label">{n.label}</dt>
          <dd className="app-stat__value">
            {n.value}
            {n.unit ? <small>{n.unit}</small> : null}
          </dd>
          {n.desc ? <dd className="app-stat__desc">{n.desc}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

const MARK: Record<"up" | "down" | "same" | "flat" | "few", string> = { up: "▲", down: "▼", same: "–", flat: "–", few: "·" };

/** 방향 표시(▲ ▼ –). 색은 반가운 변화면 초록, 살펴볼 변화면 빨강, 그 밖은 회색. 뜻은 옆 문장이 말한다. */
export function Mark({ dir, tone }: { dir: keyof typeof MARK; tone: Tone }) {
  return (
    <span className={cn("app-fam-mark", tone !== "neutral" && `app-fam-mark--${tone}`)} aria-hidden="true">
      {MARK[dir]}
    </span>
  );
}

/** 그래프 위에 놓는 한 문장 읽기. */
export function Reading({ dir, tone, children }: { dir: keyof typeof MARK; tone: Tone; children: ReactNode }) {
  return (
    <p className="app-fam-reading">
      <Mark dir={dir} tone={tone} />
      <span>{children}</span>
    </p>
  );
}

/** 오늘과 평소 견주기: 문장 + 작은 방향 표시 + 오늘 값. */
export function CompareList({ items }: { items: Compare[] }) {
  return (
    <ul className="app-list app-fam-compare">
      {items.map((c) => (
        <li key={c.key}>
          <Mark dir={c.dir} tone={c.tone} />
          <span>{c.text}</span>
          <span className="app-num app-fam-compare__val">{c.today}</span>
        </li>
      ))}
    </ul>
  );
}
