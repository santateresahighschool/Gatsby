import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Mark } from "./wordmark";

// The desktop sidebar's two pieces, shared by the console and the student shell: the school's mark and name, and one 28px nav row.
export function RailBrand({ name }: { name: string }) {
  return (
    <div className="flex h-9 items-center gap-2 px-2 text-[13px] font-semibold">
      <span className="flex w-[15px] shrink-0 justify-center">
        <Mark className="h-[10px]" />
      </span>
      <span className="truncate">{name}</span>
    </div>
  );
}

export function RailRow({
  href,
  icon: Icon,
  active,
  badge,
  children,
}: {
  href: string;
  icon: LucideIcon;
  active?: boolean;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-7 items-center gap-2 rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04]",
        active && "bg-black/[0.06] font-medium text-ink hover:bg-black/[0.06]",
      )}
    >
      <Icon size={15} strokeWidth={1.5} className="shrink-0 text-ink-3" />
      <span className="flex-1 truncate">{children}</span>
      {!!badge && <span className="num rounded-full bg-black/[0.06] px-1.5 text-[11px] leading-4 text-ink-2">{badge}</span>}
    </Link>
  );
}
