"use client";

import { useRouter } from "next/navigation";
import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { keys } from "@/lib/mealo/data";
import { clientColor } from "./palette";
import { useClientLabel, useNamesVisible } from "@/lib/mealo/store";
import type { ClientId } from "@/lib/mealo/types";

export type AvatarProps = { id: ClientId; size?: "md" | "sm"; /** true 면 이름 보이기와 상관없이 성 한 글자(보호자용) */ named?: boolean; className?: string };

/** 이용자 동그라미. 이름이 보이면 성 한 글자, 가려져 있으면 번호 끝 두 자리. */
export function Avatar({ id, size = "md", named, className }: AvatarProps) {
  const visible = useNamesVisible();
  const name = visible || named ? keys()[id]?.name : undefined;
  return (
    <span className={cn("app-avatar", size === "sm" && "app-avatar--sm", className)} style={{ background: clientColor(id) }} aria-hidden="true">
      {name ? name.slice(0, 1) : id.slice(-2)}
    </span>
  );
}

/** 화면에 보일 이름(이름 보이기가 꺼져 있으면 번호). 설정이 바뀌면 스스로 다시 그린다. */
export function ClientName({ id }: { id: ClientId }) {
  return <>{useClientLabel(id)}</>;
}

export type LinkRowProps = { href: string; className?: string; children: ReactNode };

/** 눌러서 이동하는 표의 한 줄(원본의 data-href). Enter 로도 이동한다. */
export function LinkRow({ href, className, children }: LinkRowProps) {
  const router = useRouter();
  const onKey = (e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.key === "Enter" && e.target === e.currentTarget) router.push(href);
  };
  return (
    <tr className={cn("is-link", className)} tabIndex={0} role="link" onClick={() => router.push(href)} onKeyDown={onKey}>
      {children}
    </tr>
  );
}
