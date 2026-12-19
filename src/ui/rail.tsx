import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { Mark } from "./wordmark";

// The desktop sidebar's two pieces, shared by the console and the student shell: the big mark over the school's name, and one 28px nav row.
// An ancestor marked `group/rail` with data-rail="shut" collapses both to icons only.
export function RailBrand({ name, href }: { name: string; href?: string }) {
  const body = (
    <>
      <Mark className="h-7 self-start text-ink group-data-[rail=shut]/rail:h-4 group-data-[rail=shut]/rail:self-center" />
      <span className="truncate text-[13px] text-ink-2 group-data-[rail=shut]/rail:hidden">{name}</span>
    </>
  );
  const cls = "flex flex-col gap-2 px-2 pt-3 pb-2 group-data-[rail=shut]/rail:px-0";
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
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
        "relative flex h-7 w-full items-center gap-2 rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04]",
        active && "bg-black/[0.06] font-medium text-ink hover:bg-black/[0.06]",
      )}
    >
      <Icon size={15} strokeWidth={1.5} className="shrink-0 text-ink-3" />
      <span className="flex-1 truncate group-data-[rail=shut]/rail:sr-only">{children}</span>
      {!!badge && <span className="num rounded-full bg-black/[0.06] px-1.5 text-[11px] leading-4 text-ink-2 group-data-[rail=shut]/rail:hidden">{badge}</span>}
      {!!badge && <span aria-hidden className="absolute top-1 right-1 hidden size-1.5 rounded-full bg-accent group-data-[rail=shut]/rail:block" />}
    </Link>
  );
}
