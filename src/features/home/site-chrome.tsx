// The public pages' header and footer, shared by the front page and /pricing.
import Link from "next/link";
import { cn } from "@/lib/cn";
import { SUPPORT_EMAIL } from "@/features/schools/copy";
import { Wordmark } from "@/ui/wordmark";

export const pill = "hit inline-flex items-center justify-center rounded-full font-medium transition-colors";
export const inkPill = "bg-ink text-bg hover:bg-[oklch(0.3_0.01_285)]";
export const softPill = "bg-black/[0.05] text-ink hover:bg-black/[0.08]";

// One door (ADR 0072): every public call to action is "Sign in"; the only other way in is an email to us.
export function SignInLink({ className }: { className?: string }) {
  return (
    <Link href="/sign-in" className={className}>
      Sign in
    </Link>
  );
}

export function EmailUs({ className }: { className?: string }) {
  return (
    <a href={`mailto:${SUPPORT_EMAIL}`} className={className}>
      Email us
    </a>
  );
}

const navLink = "flex h-11 items-center px-1 font-medium text-ink-2 min-[390px]:px-2 transition-colors hover:text-ink";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-bg pt-[env(safe-area-inset-top)]">
      <nav className="mx-auto flex h-auto min-h-[63px] max-w-[1120px] flex-wrap items-center justify-between py-2 px-6 lg:px-10">
        <Link href="/" aria-label="Gatsby home" className="flex h-11 items-center">
          <Wordmark className="text-[22px] min-[390px]:text-[28px]" />
        </Link>
        <div className="-mr-1 flex items-center gap-0 text-sm min-[390px]:-mr-2 min-[390px]:gap-1 min-[390px]:text-[15px] lg:gap-6">
          <Link href="/pricing" className={navLink}>
            Pricing
          </Link>
          <Link href="/guides" className={navLink}>
            Articles
          </Link>
          <Link href="/docs" className={cn(navLink, "hidden sm:flex")}>
            Docs
          </Link>
          <Link href="/sign-in" className={cn(navLink, "text-ink")}>
            Sign in
          </Link>
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <>
      <footer className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-x-6 px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] text-ink-2 lg:px-10">
        <a href="https://antiwhisper.com" className="py-3 hover:text-ink">
          Made by Antiwhisper
        </a>
        <div className="flex flex-wrap gap-x-6">
          <Link href="/docs" className="py-3 hover:text-ink">
            Docs
          </Link>
          <Link href="/privacy" className="py-3 hover:text-ink">
            Privacy
          </Link>
          <Link href="/terms" className="py-3 hover:text-ink">
            Terms
          </Link>
          {/* token-ok: popoverTarget needs a native button */}
          <button type="button" popoverTarget="why-gatsby" className="min-h-11 py-3 hover:text-ink">
            Why Gatsby?
          </button>
        </div>
      </footer>
      <WhyGatsby />
    </>
  );
}

// The footer's "Why Gatsby?" note, opened by a native popover button.
export function WhyGatsby() {
  return (
    <div id="why-gatsby" popover="auto" role="note" aria-label="Why Gatsby?" className="fixed inset-x-6 top-auto bottom-[calc(env(safe-area-inset-bottom)+72px)] m-0 ml-auto max-w-[22rem] rounded-[12px] border border-line bg-bg p-5 text-[13px] leading-5 text-ink-2 shadow-[0_12px_32px_-12px_oklch(0.2_0.01_285/0.25)] lg:right-[max(40px,calc((100vw-1120px)/2+40px))] lg:left-auto">
      Named for Jay Gatsby, who did all of it for Daisy. Our Daisy is{" "}
      <a href="https://ourdaisy.com" className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
        ourdaisy.com
      </a>
      , the Santa Teresa club hub, so Gatsby exists for the students who run them.
    </div>
  );
}
