"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { CloseIcon } from "./icons";

export type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** 아래쪽 버튼 줄(저장 · 닫기) */
  footer?: ReactNode;
  wide?: boolean;
  children: ReactNode;
};

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * 창(dialog). 열리면 첫 입력 칸으로 초점이 가고, Tab 은 창 안에서만 돌며, Esc·바깥 누르기로 닫히고,
 * 닫히면 열기 전에 있던 곳으로 초점이 돌아간다. 닫혀 있을 때는 아무것도 그리지 않는다(내용의 state 도 사라진다).
 */
export function Modal({ open, onClose, title, footer, wide, children }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const box = ref.current;
    const first = box?.querySelector<HTMLElement>("[data-autofocus]") ?? box?.querySelector<HTMLElement>("input, select, textarea") ?? box;
    first?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !ref.current) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
    if (!items.length) {
      e.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === ref.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className="mealo mealo-app app-portal">
      <div
        className="app-modal-back"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div ref={ref} className={cn("app-modal", wide && "app-modal--wide")} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} onKeyDown={onKeyDown}>
          <div className="app-modal__head">
            <h2 id={titleId} className="app-modal__title">
              {title}
            </h2>
            <button type="button" className="app-modal__close" aria-label="닫기" onClick={onClose}>
              <CloseIcon width={18} height={18} />
            </button>
          </div>
          {children}
          {footer ? <div className="app-modal__foot">{footer}</div> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
