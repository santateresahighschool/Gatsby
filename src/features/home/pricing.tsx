// The public pricing page (ADR 0052): students free forever, schools free in the limited beta, districts by contact. No list price is published.
import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { inkPill, pill, SiteFooter, SiteHeader, softPill, TalkLink } from "./site-chrome";

const display = "text-[40px] leading-none font-medium tracking-[-0.04em] sm:text-[56px] lg:text-[64px]"; // token-ok: page display type, between the scale's 56 and the hero's 112
const price = "text-[40px] leading-none font-medium tracking-[-0.035em]";
const card = "flex flex-col rounded-[16px] p-8";
const column = "mx-auto max-w-[1120px] px-6 pt-24 pb-32 lg:px-10 lg:pt-32"; // token-ok: the public pages' 40px gutter, same as the header
const cta = "h-11 px-6 text-[15px]";
const Foot = ({ children }: { children: React.ReactNode }) => <div className="mt-auto pt-8">{children}</div>;

function List({ items, dark }: { items: string[]; dark?: boolean }) {
  return (
    <ul className="mt-8 flex flex-col gap-3 text-[15px] leading-6">
      {items.map((t) => (
        <li key={t} className="flex gap-3">
          <Check size={16} strokeWidth={2} className={cn("mt-1 shrink-0", dark ? "text-bg/60" : "text-ink-3")} />
          {t}
        </li>
      ))}
    </ul>
  );
}

// The three tiers, shared by /pricing and the front page's pricing block; `level` keeps the outline right under each page's own heading.
export function PricingTiers({ level = "h2", className }: { level?: "h2" | "h3"; className?: string }) {
  const H = level;
  return (
    <div className={cn("grid gap-4 lg:grid-cols-3 lg:items-stretch", className)}>
      <section aria-labelledby="students" className={cn(card, "border border-line bg-bg")}>
        <H id="students" className="text-[17px] font-medium">
          Students
        </H>
        <p className={cn(price, "mt-6")}>$0</p>
        <p className="mt-2 text-ink-2">Free forever</p>
        <List items={["Sign up for a shift in one tap", "A text before every shift", "Your own hours page"]} />
        <Foot>
          <Link href="/sign-in" className={cn(pill, softPill, cta)}>
            Sign in
          </Link>
        </Foot>
      </section>

      <section aria-labelledby="schools" className={cn(card, "border border-ink bg-ink text-bg")}>
        <H id="schools" className="text-[17px] font-medium">
          Limited beta
        </H>
        <p className={cn(price, "mt-6")}>Free</p>
        <p className="mt-2 text-bg/70">Sign up and verify your school.</p>
        <List dark items={["Sign-ups and waitlists", "QR check-in", "Review and volunteer hours", "Grades to Canvas", "Staff duties and stipends"]} />
        <Foot>
          <Link href="/start" className={cn(pill, cta, "mt-auto self-start bg-bg text-ink hover:bg-bg/90")}>
            Start your school
          </Link>
        </Foot>
      </section>

      <section aria-labelledby="district" className={cn(card, "border border-line bg-bg")}>
        <H id="district" className="text-[17px] font-medium">
          District
        </H>
        <p className={cn(price, "mt-6")}>Contact us</p>
        <p className="mt-2 text-pretty text-ink-2">Every school in your district on Gatsby.</p>
        <Foot>
          <TalkLink className={cn(pill, inkPill, cta)} />
        </Foot>
      </section>
    </div>
  );
}

export function Pricing() {
  return (
    <div className="overflow-x-clip text-base">
      <SiteHeader />
      <main className={column}>
        <h1 className={display}>Pricing</h1>
        <PricingTiers className="mt-12 lg:mt-16" />
      </main>
      <SiteFooter />
    </div>
  );
}
