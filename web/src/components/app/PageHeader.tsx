"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { setNamesVisible } from "@/lib/mealo/data";
import { useNamesVisible } from "@/lib/mealo/store";
import { RoleSwitch } from "./RoleSwitch";
import { BackIcon, ExternalIcon, Switch } from "./ui";

export type PageHeaderProps = {
  /** 화면 제목(h1) */
  title: ReactNode;
  /** 제목 옆 한 줄(날짜, 이용자 정보 등) */
  sub?: ReactNode;
  /** 뒤로 갈 주소. 주면 '뒤로' 버튼이 생긴다. */
  back?: string;
  /** 오른쪽 버튼·선택 칸 */
  actions?: ReactNode;
};

/**
 * 화면 제목 줄 + 본문 틀. 모든 화면의 맨 바깥에 한 번 쓴다:
 *   <PageShell title="오늘" sub={…} actions={…}> …본문… </PageShell>
 * 제목 줄에는 뒤로 · 제목 · 화면별 버튼이 들어가고, 넓은 화면에서는 '이름 보이기' 스위치와 소개 사이트 링크도 여기에 놓인다
 * (좁은 화면에서는 틀의 윗줄이 그 둘을 보여 준다).
 */
export function PageShell({ children, ...header }: PageHeaderProps & { children: ReactNode }) {
  return (
    <>
      <PageHeader {...header} />
      <main className="app-page">{children}</main>
    </>
  );
}

/** 관리사용/보호자용 바꾸기 + '이름 보이기' 스위치 + 소개 사이트 링크. 넓은 화면은 제목 줄, 좁은 화면은 틀의 윗줄에 놓인다. */
export function AppTools({ className }: { className?: string }) {
  const names = useNamesVisible();
  return (
    <div className={cn("app-tools app-no-print", className)}>
      <RoleSwitch role="staff" />
      <Switch checked={names} onChange={setNamesVisible} label={names ? "이름 보임" : "번호만 보임"} />
      <Link href="/" className="app-site-link">
        <span className="app-site-link__text">Mealo 소개</span>
        <ExternalIcon width={14} height={14} />
      </Link>
    </div>
  );
}

export function PageHeader({ title, sub, back, actions }: PageHeaderProps) {
  return (
    <header className="app-top">
      {back ? (
        <Link href={back} className="app-top__back" aria-label="뒤로">
          <BackIcon width={15} height={15} />
          뒤로
        </Link>
      ) : null}
      <div className="app-top__heading">
        <h1 className="app-top__title">{title}</h1>
        {sub ? <div className="app-top__sub">{sub}</div> : null}
      </div>
      {actions ? <div className="app-top__actions app-no-print">{actions}</div> : null}
      <AppTools className="app-top__tools" />
    </header>
  );
}
