import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

type HScrollProps = {
  children: ReactNode;
  /** gap between items in px */
  gap?: number;
  /** horizontal padding so the first item aligns with the content column while the track bleeds full width */
  padStart?: number | string;
  padEnd?: number | string;
  className?: string;
  ariaLabel?: string;
};

/** Native horizontal scroll track (hidden scrollbar) used by the product / doctor carousels. */
export function HScroll({ children, gap = 12, padStart, padEnd, className, ariaLabel }: HScrollProps) {
  const style: CSSProperties = {
    gap,
    paddingInlineStart: padStart,
    paddingInlineEnd: padEnd,
    // scroll-snap aligns items to the padding box edge; keep the first item inside the padding
    scrollPaddingInlineStart: padStart,
    scrollPaddingInlineEnd: padEnd,
  };
  return (
    <div className={cn("mealo-hscroll", className)} style={style} role="list" aria-label={ariaLabel}>
      {children}
    </div>
  );
}
