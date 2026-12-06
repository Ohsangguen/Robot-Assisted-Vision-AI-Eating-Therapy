import Link from "next/link";
import { cn } from "@/lib/utils";

export type AppRole = "staff" | "family";

const ROLES: Array<{ role: AppRole; label: string; href: string }> = [
  { role: "staff", label: "관리사용", href: "/app" },
  { role: "family", label: "보호자용", href: "/app/family" },
];

/** 관리사용(/app) ↔ 보호자용(/app/family) 바꾸기. 두 버전의 윗줄에 같은 모양으로 놓인다. */
export function RoleSwitch({ role, className }: { role: AppRole; className?: string }) {
  return (
    <nav className={cn("app-seg app-role", className)} aria-label="버전 바꾸기">
      {ROLES.map((r) => (
        <Link key={r.role} href={r.href} className={cn("app-seg__item app-role__item", r.role === role && "is-active")} aria-current={r.role === role ? "true" : undefined}>
          {r.label}
        </Link>
      ))}
    </nav>
  );
}
