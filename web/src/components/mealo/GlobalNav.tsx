"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { Locale } from "@/content/locale";
import { SITE } from "@/content/site";
import { UI } from "@/content/ui";
import { MealoLogo } from "./ui/Logo";
import { ChevronDownIcon, HamburgerIcon } from "./ui/icons";
import { LangSwitch } from "./LangSwitch";
import { NavDrawer } from "./NavDrawer";
import s from "./GlobalNav.module.css";

const isCurrent = (pathname: string, href: string) => {
  const path = href.split("#")[0];
  return !href.includes("#") && path !== "/" && (pathname === path || pathname.startsWith(`${path}/`));
};

/** Sticky 48px header: cream over the hero at the top, white once stuck. */
export function GlobalNav({ locale = "ko" }: { locale?: Locale }) {
  const pathname = usePathname();
  const site = SITE[locale];
  const ui = UI[locale].nav;
  const navRef = useRef<HTMLElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const audienceRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [audienceOpen, setAudienceOpen] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const nav = navRef.current;
      if (!nav) return;
      setScrolled(nav.getBoundingClientRect().top <= 0 && window.scrollY > 0);
    };
    const onScroll = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!audienceOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAudienceOpen(false);
        audienceRef.current?.querySelector("button")?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!audienceRef.current?.contains(e.target as Node)) setAudienceOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [audienceOpen]);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    menuBtnRef.current?.focus();
  }, []);

  const audienceCurrent = site.audience.some((l) => isCurrent(pathname, l.href));

  return (
    <header ref={navRef} className={cn(s.nav, scrolled && s.navScrolled)} data-locale={locale}>
      <Link href={site.home} className={s.logo} aria-label={ui.home}>
        <MealoLogo size={24} mono="rgba(0,0,0,0.89)" />
      </Link>

      <div className={s.right}>
        <nav className={s.links} aria-label={ui.mainMenu}>
          <div
            ref={audienceRef}
            className={s.dropdown}
            onMouseEnter={() => setAudienceOpen(true)}
            onMouseLeave={() => setAudienceOpen(false)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setAudienceOpen(false);
            }}
          >
            <button
              type="button"
              className={cn(s.link, audienceCurrent && s.linkCurrent)}
              aria-expanded={audienceOpen}
              aria-controls="mealo-nav-audience"
              onClick={() => setAudienceOpen((v) => !v)}
            >
              {ui.audience}
              <ChevronDownIcon size={13} className={cn(s.caret, audienceOpen && s.caretOpen)} />
            </button>
            <div id="mealo-nav-audience" className={cn(s.panel, audienceOpen && s.panelOpen)} inert={!audienceOpen}>
              <ul className={s.panelList}>
                {site.audience.map((item) => {
                  const current = isCurrent(pathname, item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={cn(s.panelLink, current && s.panelLinkCurrent)}
                        aria-current={current ? "page" : undefined}
                        onClick={() => setAudienceOpen(false)}
                      >
                        <span className={s.panelLabel}>{item.label}</span>
                        {item.desc ? <span className={s.panelDesc}>{item.desc}</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
          {site.nav.map((item) => {
            const current = isCurrent(pathname, item.href);
            return (
              <Link key={item.href} href={item.href} className={cn(s.link, current && s.linkCurrent)} aria-current={current ? "page" : undefined}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <LangSwitch locale={locale} className={s.lang} />
        <Link href={site.app.href} className={s.login}>
          {site.app.label}
        </Link>
        <button
          ref={menuBtnRef}
          type="button"
          className={s.menuBtn}
          aria-label={ui.openMenu}
          aria-expanded={drawerOpen}
          aria-controls="mealo-nav-drawer"
          onClick={() => setDrawerOpen(true)}
        >
          <HamburgerIcon />
        </button>
      </div>
      <NavDrawer id="mealo-nav-drawer" open={drawerOpen} onClose={closeDrawer} locale={locale} />
    </header>
  );
}
