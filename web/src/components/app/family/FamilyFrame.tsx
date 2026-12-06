"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { MealoLogo } from "@/components/mealo/ui/Logo";
import { age, client, nameOf } from "@/lib/mealo/data";
import { useMealo } from "@/lib/mealo/store";
import type { Client } from "@/lib/mealo/types";
import { DEMO_NOTICE, NOT_MEDICAL_NOTICE } from "../notices";
import { RoleSwitch } from "../RoleSwitch";
import { ButtonLink, Card, Chip, EmptyState, Skeleton } from "../ui";

export type FamilyTab = "today" | "trends" | "foods" | "nutrition" | "meals" | "report" | "notes";

const TABS: Array<{ tab: FamilyTab; label: string; path: string }> = [
  { tab: "today", label: "오늘", path: "" },
  { tab: "trends", label: "추이", path: "/trends" },
  { tab: "foods", label: "음식", path: "/foods" },
  { tab: "nutrition", label: "영양", path: "/nutrition" },
  { tab: "meals", label: "기록", path: "/meals" },
  { tab: "report", label: "리포트", path: "/report" },
  { tab: "notes", label: "전하는 말", path: "/notes" },
];

/** 보호자용 주소. 모든 보호자용 화면은 주소의 이용자 번호 하나만 다룬다. */
export const familyHref = (id: string, path = ""): string => `/app/family/${id}${path}`;
/** 고르기 화면으로 돌아가는 주소(데모에만 있는 길). */
export const FAMILY_PICK_HREF = "/app/family?pick=1";

/** 보호자용 윗줄(로고 · '보호자용' · 관리사용/보호자용 바꾸기)과 알림 줄. 고르기 화면도 같이 쓴다. */
export function FamilyBar({ children }: { children?: ReactNode }) {
  return (
    <header className="app-fam-head app-no-print">
      <div className="app-fam-bar">
        <Link href="/app/family" className="app-brand" aria-label="Mealo 보호자용 처음 화면">
          <MealoLogo size={22} />
        </Link>
        <span className="app-brand__tag">보호자용</span>
        <RoleSwitch role="family" className="app-fam-bar__role" />
      </div>
      {children}
      <div className="app-notice app-fam-notice">
        <p className="app-fam-col app-notice__in">
          <Chip tone="demo">가상 데이터</Chip>
          <span>{DEMO_NOTICE}</span>
          <span>{NOT_MEDICAL_NOTICE}</span>
        </p>
      </div>
    </header>
  );
}

type Person = { client: Client; name: string; age: number } | undefined;

/**
 * 보호자용 화면의 틀: 윗줄 · 가족 이름 · 탭 · 가운데 한 칸 본문.
 * 주소의 번호가 없는 사람이면 본문 대신 안내를 보여 준다(본문은 그려지지 않는다).
 */
export function FamilyFrame({ id, tab, children }: { id: string; tab: FamilyTab; children: ReactNode }) {
  const person = useMealo((): Person => {
    const c = client(id);
    return c ? { client: c, name: nameOf(c.id), age: age(c) } : undefined;
  });
  // 탭이 일곱 개라 폰에서는 가로로 밀린다: 켜진 탭이 보이게 옮겨 둔다.
  const tabsRef = useRef<HTMLDivElement>(null);
  const ready = !!person;
  useEffect(() => {
    const row = tabsRef.current;
    const on = row?.querySelector<HTMLElement>(".is-active");
    if (row && on) row.scrollLeft = Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2);
  }, [tab, ready]);
  return (
    <div className="app-fam">
      <FamilyBar>
        {person ? (
          <>
            <div className="app-fam-col app-fam-who">
              <div>
                <h1 className="app-fam-who__name">{person.name} 님</h1>
                <div className="app-fam-who__sub">
                  {person.age}세 · {person.client.texture}
                </div>
              </div>
              <Link href={FAMILY_PICK_HREF} className="app-fam-who__switch">
                다른 분 보기 (데모)
              </Link>
            </div>
            <nav className="app-tabs app-fam-tabs" aria-label="보호자용 메뉴">
              <div ref={tabsRef} className="app-fam-col app-tabs__in">
                {TABS.map((t) => (
                  <Link key={t.tab} href={familyHref(id, t.path)} className={cn("app-tabs__item", t.tab === tab && "is-active")} aria-current={t.tab === tab ? "page" : undefined}>
                    {t.label}
                  </Link>
                ))}
              </div>
            </nav>
          </>
        ) : null}
      </FamilyBar>
      <main className="app-fam-col app-fam-main">
        {person === null ? (
          <div className="app-stack">
            <Skeleton height={160} />
            <Skeleton height={220} />
          </div>
        ) : person ? (
          children
        ) : (
          <FamilyNotFound>찾을 수 없는 분이에요.</FamilyNotFound>
        )}
      </main>
    </div>
  );
}

/** 없는 사람 · 남의 기록 주소일 때의 안내. */
export function FamilyNotFound({ children, backHref }: { children: ReactNode; backHref?: string }) {
  return (
    <Card>
      <EmptyState action={<ButtonLink href={backHref ?? FAMILY_PICK_HREF}>{backHref ? "식사 기록으로 돌아가기" : "처음 화면으로 돌아가기"}</ButtonLink>}>{children}</EmptyState>
    </Card>
  );
}
