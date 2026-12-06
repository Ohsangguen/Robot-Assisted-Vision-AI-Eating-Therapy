"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { Locale } from "@/content/locale";
import { SITE } from "@/content/site";
import { UI } from "@/content/ui";
import { LangSwitch } from "./LangSwitch";
import { HScroll } from "./ui/HScroll";
import { SHOT } from "@/content/shots";
import { ShotImg } from "./sections/kit";
import { CarouselChevronIcon, CloseIcon, ExternalLinkIcon, MailIcon } from "./ui/icons";
import s from "./NavDrawer.module.css";

/** one real image per card, in card order, so the row never repeats */
const CARD_SHOTS = [SHOT.heroSm, SHOT.chew, SHOT.praise, SHOT.docking, SHOT.turnLeft];

type NavDrawerProps = {
  id: string;
  open: boolean;
  onClose: () => void;
  locale?: Locale;
};

/** Right slide-in menu (480px, full height on mobile) with a page curtain. */
export function NavDrawer({ id, open, onClose, locale = "ko" }: NavDrawerProps) {
  const site = SITE[locale];
  const ui = UI[locale].nav;
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    closeBtnRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <>
      <div className={cn(s.curtain, open && s.curtainOpen)} onClick={onClose} aria-hidden="true" />
      <aside id={id} className={cn(s.drawer, open && s.drawerOpen)} role="dialog" aria-modal="true" aria-label={ui.menu} inert={!open}>
        <div className={s.header}>
          <span className={s.title}>{ui.menu}</span>
          <div className={s.headerBtns}>
            <LangSwitch locale={locale} className={s.lang} onNavigate={onClose} />
            <Link href={site.contact.href} className={s.iconBtn} aria-label={site.contact.label} onClick={onClose}>
              <MailIcon size={20} />
            </Link>
            <button ref={closeBtnRef} type="button" className={s.iconBtn} aria-label={ui.closeMenu} onClick={onClose}>
              <CloseIcon size={20} />
            </button>
          </div>
        </div>

        <div className={s.scroll}>
          <p className={s.eyebrow}>{ui.explore}</p>
          <ul className={s.list}>
            {site.drawerExplore.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={s.row} onClick={onClose}>
                  <span>{item.label}</span>
                  <CarouselChevronIcon size={24} className={s.chevron} />
                </Link>
              </li>
            ))}
          </ul>

          <p className={s.eyebrow}>{ui.whatItDoes}</p>
          <HScroll gap={15} padStart={16} padEnd={16} className={s.cards} ariaLabel={ui.whatItDoes}>
            {site.drawerCards.map((item, i) => (
              <div key={item.name} role="listitem">
                <Link href={item.href} className={cn(s.card, "mealo-lift")} onClick={onClose}>
                  <span className={s.cardRx}>{item.kicker}</span>
                  <ShotImg shot={CARD_SHOTS[i % CARD_SHOTS.length]} className={s.cardArt} />
                  <span className={s.cardName}>{item.name}</span>
                </Link>
              </div>
            ))}
          </HScroll>

          <p className={s.eyebrow}>{ui.learnMore}</p>
          <ul className={s.list}>
            {site.drawerLearn.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={cn(s.row, s.rowSmall)} onClick={onClose}>
                  <span>{item.label}</span>
                  <CarouselChevronIcon size={24} className={s.chevron} />
                </Link>
              </li>
            ))}
          </ul>

          <p className={s.eyebrow}>{ui.appEyebrow}</p>
          <Link href={site.app.href} className={s.hersCard} onClick={onClose}>
            <span className={s.hersThumb} aria-hidden="true">
              <ShotImg shot={SHOT.front} className={s.thumbImg} />
            </span>
            <span className={s.hersText}>
              <span className={s.hersName}>{site.app.label}</span>
              <span className={s.hersCaption}>{ui.appCaption}</span>
            </span>
            <ExternalLinkIcon stroke="rgba(0,0,0,0.88)" />
          </Link>
        </div>
      </aside>
    </>
  );
}
