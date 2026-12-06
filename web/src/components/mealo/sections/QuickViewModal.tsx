"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import type { Locale } from "@/content/locale";
import { UI } from "@/content/ui";
import { cn } from "@/lib/utils";
import { CloseIcon } from "../ui/icons";
import type { Shot } from "@/content/shots";
import { AppShot, type AppFrame } from "./AppShot";
import { PhoneClip, PillLink, Robot, type LinkRef, type RobotLook, type VideoRef } from "./kit";
import styles from "./ComponentCards.module.css";

export type BoxArt =
  | { kind: "robot"; look: RobotLook }
  /** the phone (a render of the model) playing a clip of the confirmed face on its screen */
  | { kind: "phone"; video: VideoRef }
  /** a real screenshot of the caregiver web in a drawn frame; `ratio` crops it from the top */
  | { kind: "app"; shot: Shot; frame: AppFrame; ratio?: string; zoom?: number; origin?: string };

export type BoxItem = {
  id: string;
  chips: { label: string; accent?: boolean }[];
  name: string;
  sub: string;
  /** small third line on the card */
  hint: string;
  art: BoxArt;
  /** shown at the top of the quick view instead of `art` */
  detailArt?: BoxArt;
  detail: { text: string; points: string[]; note?: string; cta: LinkRef };
};

export function BoxArtView({ art, className }: { art: BoxArt; className?: string }) {
  if (art.kind === "app") return <AppShot shot={art.shot} frame={art.frame} ratio={art.ratio} zoom={art.zoom} origin={art.origin} className={className} />;
  if (art.kind === "phone") return <PhoneClip video={art.video} className={className} />;
  return <Robot look={art.look} className={className} />;
}

type Props = {
  item: BoxItem;
  /** plays the exit transition; the parent unmounts after it */
  closing?: boolean;
  onClose: () => void;
  locale?: Locale;
};

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Quick-view dialog for a card. Esc / X / scrim close; focus is trapped and restored; page scroll is locked. */
export function QuickViewModal({ item, closing, onClose, locale = "ko" }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const nodes = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const current = document.activeElement;
      if (e.shiftKey && (current === first || !dialogRef.current.contains(current))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (current === last || !dialogRef.current.contains(current))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [onClose]);

  const { detail } = item;
  return createPortal(
    <div className={cn("mealo", styles.overlay, closing && styles.overlayClosing)} lang={locale} onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        onClick={(e) => e.stopPropagation()}
      >
        <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label={UI[locale].modal.close}>
          <CloseIcon size={20} />
        </button>
        <div className={styles.modalStage} aria-hidden="true">
          <BoxArtView art={item.detailArt ?? item.art} className={styles.modalImage} />
        </div>
        <div className={cn(styles.chips, styles.modalChips)}>
          {item.chips.map((chip) => (
            <span key={chip.label} className={cn(styles.chip, chip.accent ? styles.chipNew : styles.modalChip)}>
              {chip.label}
            </span>
          ))}
        </div>
        <h3 id={titleId} className={styles.modalTitle}>
          {item.name}
        </h3>
        <p className={styles.modalSub}>{detail.text}</p>
        <ul className={styles.modalPoints}>
          {detail.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
        {detail.note ? <p className={styles.modalPrice}>{detail.note}</p> : null}
        <PillLink link={detail.cta} bg="var(--t-how-pill-bg, var(--mealo-trt-navy))" fg="var(--t-how-pill-fg, var(--mealo-trt-gold))" className={styles.modalCta} />
      </div>
    </div>,
    document.body,
  );
}
