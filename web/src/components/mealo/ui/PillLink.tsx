import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ArrowRightIcon } from "./icons";

type PillLinkProps = {
  href: string;
  children: ReactNode;
  bg?: string;
  fg?: string;
  glass?: boolean;
  arrow?: boolean;
  className?: string;
};

/** The 48px pill CTA as a client-side route link (same look as PillButton). */
export function PillLink({ href, children, bg, fg, glass, arrow, className }: PillLinkProps) {
  const style = { ...(bg ? { "--pill-bg": bg } : {}), ...(fg ? { "--pill-fg": fg } : {}) } as CSSProperties;
  return (
    <Link href={href} className={cn("mealo-pill", glass && "mealo-pill--glass", className)} style={style}>
      <span>{children}</span>
      {arrow ? <ArrowRightIcon size={16} /> : null}
    </Link>
  );
}
