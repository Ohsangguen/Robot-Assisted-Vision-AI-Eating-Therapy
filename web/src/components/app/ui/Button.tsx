import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "default" | "primary" | "accent" | "warn" | "ghost";
export type ButtonSize = "sm" | "md" | "big";

type Common = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
};

export type ButtonProps = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;
export type ButtonLinkProps = Common & { href: string; "aria-label"?: string };

const classes = (variant: ButtonVariant, size: ButtonSize, className?: string): string =>
  cn("app-btn", variant !== "default" && `app-btn--${variant}`, size !== "md" && `app-btn--${size}`, className);

/** 버튼. variant: default(흰 바탕) · primary(파랑) · accent(옅은 파랑, 한 화면에 하나만) · warn(지우기) · ghost. */
export function Button({ variant = "default", size = "md", className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={classes(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}

/** 버튼 모양의 앱 안쪽 링크(next/link). */
export function ButtonLink({ variant = "default", size = "md", className, children, href, ...rest }: ButtonLinkProps) {
  return (
    <Link href={href} className={classes(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}
