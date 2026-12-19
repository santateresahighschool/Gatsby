// The front page's closing footer: the last call to start, every link in one row, then an oversized wordmark cropped by the page's bottom edge.
import Link from "next/link";
import { cn } from "@/lib/cn";
import { inkPill, pill, softPill, TalkLink, WhyGatsby } from "./site-chrome";

const closing = "text-[48px] leading-[1.02] font-medium tracking-[-0.04em] text-balance lg:text-[80px]"; // token-ok: closing display type
const column = "mx-auto flex max-w-[1120px] flex-col items-center px-6 pt-24 text-center lg:px-10 lg:pt-32"; // token-ok: the public pages' 40px gutter, same as the header
const link = "flex min-h-11 items-center hover:text-ink";
const LINKS = [
  ["/pricing", "Pricing"],
  ["/guides", "Articles"],
  ["/docs", "Docs"],
  ["/student-data", "Student data"],
  ["/privacy", "Privacy"],
  ["/terms", "Terms"],
] as const;

export function MegaFooter() {
  return (
    <footer className="mt-32 overflow-hidden border-t border-line">
      <div className={column}>
        <p className={cn("max-w-[12ch] lg:max-w-[16ch]", closing)}>Run your student body on Gatsby.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3 text-[15px]">
          <Link href="/start" className={cn(pill, inkPill, "h-11 px-6")}>
            Get started
          </Link>
          <TalkLink className={cn(pill, softPill, "h-11 px-6")} />
        </div>
        <nav aria-label="Footer" className="mt-24 flex flex-wrap justify-center gap-x-6 text-[15px] text-ink-2 lg:mt-32 lg:gap-x-8">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className={link}>
              {label}
            </Link>
          ))}
          {/* token-ok: popoverTarget needs a native button */}
          <button type="button" popoverTarget="why-gatsby" className={link}>
            Why Gatsby?
          </button>
          <a href="https://antiwhisper.com" className={link}>
            Made by Antiwhisper
          </a>
        </nav>
      </div>
      <div aria-hidden className="mt-12 h-[0.62em] text-[31vw] select-none lg:mt-16">
        <p className="bg-gradient-to-b from-ink/20 to-ink/0 bg-clip-text pr-[0.04em] text-center leading-none font-semibold tracking-[-0.05em] text-transparent">Gatsby</p>
      </div>
      <WhyGatsby />
    </footer>
  );
}
