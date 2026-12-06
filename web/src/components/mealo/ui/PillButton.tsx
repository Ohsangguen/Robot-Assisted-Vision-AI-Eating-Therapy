import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ArrowRightIcon } from "./icons";

export type PillButtonProps = {
  href?: string;
  children: ReactNode;
  /** background color (CSS color) */
  bg?: string;
  /** text color (CSS color) */
  fg?: string;
  /** translucent white "glass" variant with backdrop blur */
  glass?: boolean;
  /** show the arrow icon after the label */
  arrow?: boolean;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  type?: "button" | "submit";
  ariaLabel?: string;
};

/**
 * The 48px pill CTA used across hims.com. Pass `bg`/`fg` for the per-section palette
 * (e.g. bg="var(--mealo-wl-accent)" fg="var(--mealo-wl-accent-ink)").
 */
export function PillButton({
  href,
  children,
  bg,
  fg,
  glass,
  arrow,
  className,
  style,
  onClick,
  type = "button",
  ariaLabel,
}: PillButtonProps) {
  const vars = {
    ...(bg ? { "--pill-bg": bg } : {}),
    ...(fg ? { "--pill-fg": fg } : {}),
    ...style,
  } as CSSProperties;
  const classes = cn("mealo-pill", glass && "mealo-pill--glass", className);
  const content = (
    <>
      <span>{children}</span>
      {arrow ? <ArrowRightIcon size={16} /> : null}
    </>
  );
  if (href) {
    const external = /^https?:/.test(href);
    return (
      <a
        href={href}
        className={classes}
        style={vars}
        aria-label={ariaLabel}
        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      >
        {content}
      </a>
    );
  }
  return (
    <button type={type} className={classes} style={vars} onClick={onClick} aria-label={ariaLabel}>
      {content}
    </button>
  );
}
