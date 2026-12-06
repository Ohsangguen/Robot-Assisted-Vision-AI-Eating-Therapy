"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type DisclaimerProps = {
  children: ReactNode;
  /** dark text variant for light sections */
  dark?: boolean;
  className?: string;
};

/** Legal copy clamped to two lines with the centered "Read more" / "Read less" toggle. */
export function Disclaimer({ children, dark, className }: DisclaimerProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className={cn("mealo-disclaimer", dark && "mealo-disclaimer--dark", className)}>
      <p className={cn("mealo-disclaimer__text", open && "mealo-disclaimer__text--open")}>{children}</p>
      <button
        type="button"
        className="mealo-disclaimer__toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? "Read less" : "Read more"}
      </button>
    </div>
  );
}
