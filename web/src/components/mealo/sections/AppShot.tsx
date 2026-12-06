import type { CSSProperties } from "react";
import type { Shot } from "@/content/shots";
import { cn } from "@/lib/utils";
import styles from "./AppShot.module.css";

export type AppFrame = "browser" | "doc" | "phone";

type Props = {
  /** a real screenshot of the caregiver web (SHOT.app*) */
  shot: Shot;
  frame: AppFrame;
  /** aspect ratio of the visible part of the screenshot (it is cropped from the top); defaults to the whole image */
  ratio?: string;
  /** enlarge the screenshot inside the frame around `origin` (CSS transform-origin), to make a small card legible */
  zoom?: number;
  origin?: string;
  /** text in the browser frame's address pill */
  address?: string;
  alt?: string;
  eager?: boolean;
  className?: string;
};

/** A real app screenshot inside a drawn frame: a browser window, a sheet of paper, or a phone. Size it by width. */
export function AppShot({ shot, frame, ratio, zoom, origin = "0% 0%", address = "Mealo · 보호자 웹", alt = "", eager, className }: Props) {
  const style = { "--shot-ratio": ratio ?? `${shot.w} / ${shot.h}` } as CSSProperties;
  return (
    <span className={cn(styles.frame, styles[frame], className)} data-shot="app" data-frame={frame} style={style}>
      {frame === "browser" ? (
        <span className={styles.bar} aria-hidden="true">
          <i />
          <i />
          <i />
          <b>{address}</b>
        </span>
      ) : null}
      <span className={styles.view}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shot.src} width={shot.w} height={shot.h} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} className={styles.img} style={zoom ? { transform: `scale(${zoom})`, transformOrigin: origin } : undefined} />
      </span>
    </span>
  );
}
