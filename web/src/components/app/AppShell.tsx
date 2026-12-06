"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { cn } from "@/lib/utils";
import { MealoLogo } from "@/components/mealo/ui/Logo";
import { useReal } from "@/lib/mealo/store";
import { DEMO_NOTICE, NOT_MEDICAL_NOTICE } from "./notices";
import { AppTools } from "./PageHeader";
import { Chip, DataIcon, MenuIcon, MeasureIcon, PeopleIcon, RecordsIcon, ReportIcon, TodayIcon, ToastProvider } from "./ui";

type NavItem = { href: string; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> };

export const APP_NAV: NavItem[] = [
  { href: "/app", label: "오늘", Icon: TodayIcon },
  { href: "/app/measure", label: "식사 측정", Icon: MeasureIcon },
  { href: "/app/clients", label: "이용자", Icon: PeopleIcon },
  { href: "/app/menu", label: "식단표", Icon: MenuIcon },
  { href: "/app/records", label: "기록", Icon: RecordsIcon },
  { href: "/app/report", label: "리포트", Icon: ReportIcon },
  { href: "/app/data", label: "데이터 보관", Icon: DataIcon },
];

/** 지금 주소가 속한 메뉴. 식사 중(/app/meal/…)은 '오늘'에 든다. */
function activeHref(pathname: string): string {
  const hit = APP_NAV.slice(1).find((n) => pathname === n.href || pathname.startsWith(n.href + "/"));
  return hit ? hit.href : "/app";
}

export { DEMO_NOTICE, NOT_MEDICAL_NOTICE };

const Nav = ({ active, icons }: { active: string; icons: boolean }) => (
  <>
    {APP_NAV.map(({ href, label, Icon }) => (
      <Link key={href} href={href} className={cn(icons ? "app-nav__item" : "app-tabs__item", active === href && "is-active")} aria-current={active === href ? "page" : undefined}>
        {icons ? <Icon /> : null}
        <span>{label}</span>
      </Link>
    ))}
  </>
);

/**
 * /app 아래 모든 화면의 틀.
 * 넓은 화면(1025px 이상): 왼쪽 메뉴(로고 · 메뉴 · 알림 문구) + 본문. 본문 윗줄은 각 화면이 `PageHeader` 로 그린다.
 * 좁은 화면: 왼쪽 메뉴 대신 윗줄(로고 · 이름 보이기 · 소개 링크) · 가로 탭 · 알림 줄.
 * 여기까지가 관리사용이다. 보호자용(/app/family…)은 이 틀을 쓰지 않는다.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/app";
  const active = activeHref(pathname);
  const real = useReal(); // 앱 서버로 열었을 때: 가상 데이터가 아니다
  // 보호자용(/app/family…)은 왼쪽 메뉴 없이 자기 틀(FamilyFrame)을 그린다.
  if (pathname === "/app/family" || pathname.startsWith("/app/family/"))
    return (
      <div className="mealo mealo-app">
        <ToastProvider>{children}</ToastProvider>
      </div>
    );
  return (
    <div className="mealo mealo-app">
      <ToastProvider>
        <div className="app-shell">
          <aside className="app-side">
            <div className="app-side__brand">
              <Link href="/app" className="app-brand" aria-label="Mealo 보호자 웹 처음 화면">
                <MealoLogo size={24} />
              </Link>
              <span className="app-brand__tag">보호자 웹</span>
            </div>
            <nav className="app-nav" aria-label="보호자 웹 메뉴">
              <Nav active={active} icons />
            </nav>
            <div className="app-side__foot">
              {real ? null : <Chip tone="demo">가상 데이터</Chip>}
              {real ? null : <p>{DEMO_NOTICE}</p>}
              <p>{NOT_MEDICAL_NOTICE}</p>
            </div>
          </aside>
          <div className="app-body">
            <header className="app-header">
              <div className="app-header__in">
                <Link href="/app" className="app-brand" aria-label="Mealo 보호자 웹 처음 화면">
                  <MealoLogo size={24} />
                </Link>
                <span className="app-brand__tag">보호자 웹</span>
                <AppTools className="app-header__tools" />
              </div>
            </header>
            <nav className="app-tabs" aria-label="보호자 웹 메뉴">
              <div className="app-tabs__in">
                <Nav active={active} icons={false} />
              </div>
            </nav>
            <div className="app-notice">
              <p className="app-notice__in">
                {real ? null : <Chip tone="demo">가상 데이터</Chip>}
                {real ? null : <span>{DEMO_NOTICE}</span>}
                <span>{NOT_MEDICAL_NOTICE}</span>
              </p>
            </div>
            <div className="app-main">{children}</div>
          </div>
        </div>
      </ToastProvider>
    </div>
  );
}
