import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CARDS, MORE } from "@/features/home/features";
import { DoorVignette, GradesVignette, HoursVignette, ReviewVignette, ScheduleVignette, SignupsVignette } from "@/features/home/vignettes";
import { Partners } from "@/features/home/partners";
import { Wordmark } from "@/ui/wordmark";

const pill = "hit inline-flex items-center rounded-full font-medium transition-colors";
const ink = "bg-ink text-bg hover:bg-[oklch(0.3_0.01_285)]";

const display = "font-medium text-[64px] leading-none tracking-[-0.045em] lg:text-[112px]"; // token-ok: hero display type, larger than the scale
const closing = "text-[48px] leading-[1.02] font-medium tracking-[-0.04em] lg:text-[80px]"; // token-ok: closing display type
const ART: Record<string, () => React.ReactNode> = { signups: SignupsVignette, door: DoorVignette, review: ReviewVignette, hours: HoursVignette, grades: GradesVignette, scheduling: ScheduleVignette };
// The public front page, laid out like linear.app: a hairline header, one left edge shared by the logo, the headline, the buttons and the console frame, then a Linear-style feature grid of built vignettes (ADR 0038).
export function Home() {
  return (
    <div className="overflow-x-clip text-base">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <nav className="mx-auto flex h-[63px] max-w-[1120px] items-center justify-between px-6 lg:px-10">
          <Link href="/" aria-label="Gatsby home" className="flex h-11 items-center">
            <Wordmark className="text-[28px]" />
          </Link>
          <div className="flex items-center gap-5 text-[14px]">
            <Link href="/sign-in" className="flex h-11 items-center font-medium text-ink-2 transition-colors hover:text-ink">
              Log in
            </Link>
            <Link href="/sign-in" className="group flex h-11 items-center">
              <span className={`${pill} ${ink} h-8 px-3.5`}>Get started</span>
            </Link>
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-[1120px] px-6 lg:px-10">
        <section className="pt-24 lg:pt-32">
          <h1 className={display}>ASB, done.</h1>
          <p className="mt-6 max-w-[22rem] text-[20px] leading-7 text-ink-2 lg:mt-8 lg:max-w-[44rem] lg:text-[22px] lg:leading-8">Events, sign-ups, hours and money for any school&apos;s student body.</p>
          <div className="mt-8 flex gap-3 text-[15px] lg:mt-12">
            <Link href="/sign-in" className={`${pill} ${ink} h-11 px-6`}>
              Get started
            </Link>
            <a href="mailto:hello@antiwhisper.com" className={`${pill} h-11 bg-black/[0.05] px-6 text-ink hover:bg-black/[0.08]`}>
              Talk to us
            </a>
          </div>
        </section>

        <div className="mt-16 w-[760px] rounded-[16px] border border-line bg-panel p-2 lg:mt-32 lg:w-full lg:p-3">
          <Image src="/home/console.png" width={2560} height={1520} alt="The Gatsby console listing shifts and who signed up" priority sizes="(min-width: 1024px) 1040px, 760px" className="h-auto w-full rounded-[10px] border border-line" />
        </div>

        <div className="pt-8 lg:pt-12">
          <Partners />
        </div>

        <section aria-labelledby="everything" className="mt-32 lg:mt-32">
          <h2 id="everything" className="max-w-[20ch] text-[40px] leading-[1.05] font-medium tracking-[-0.035em] lg:max-w-[22ch] lg:text-[56px]">
            Everything your student body runs on.
          </h2>
          <div className="mt-12 grid gap-4 min-[680px]:grid-cols-2 lg:mt-20 lg:grid-cols-3">
            {CARDS.map((f) => {
              const Art = ART[f.id];
              return (
                <article key={f.id} id={f.id} className="flex scroll-mt-24 flex-col overflow-hidden rounded-[16px] border border-line bg-panel">
                  <div className="grid h-[244px] place-items-center overflow-hidden">
                    <Art />
                  </div>
                  <div className="flex items-center gap-4 px-6 pb-6">
                    <p className="flex-1 text-[16px] leading-6 font-medium text-ink">{f.title}</p>
                    <Link href="/sign-in" aria-label={`Get started: ${f.title.replace(".", "").toLowerCase()}`} className="group grid size-11 shrink-0 place-items-center">
                      <span className="grid size-8 place-items-center rounded-full border border-line bg-bg text-ink-2 transition-colors group-hover:text-ink">
                        <ArrowRight size={15} strokeWidth={1.75} />
                      </span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="mt-16 grid gap-0 sm:grid-cols-3 sm:gap-6 lg:mt-20">
            {MORE.map((f) => (
              <p key={f.id} className="border-t border-line py-5 text-[16px] leading-6 font-medium text-ink sm:pt-5 sm:pb-0">
                {f.title}
              </p>
            ))}
          </div>
        </section>

        <section className="py-32">
          <p className={`max-w-[12ch] lg:max-w-none ${closing}`}>Run your year on Gatsby.</p>
          <Link href="/sign-in" className={`${pill} ${ink} mt-8 h-11 px-6 text-[15px]`}>
            Get started
          </Link>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-x-6 px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] text-ink-2 lg:px-10">
        <a href="https://antiwhisper.com" className="py-3 hover:text-ink">
          Made by Antiwhisper
        </a>
        <div className="flex gap-6">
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
      <div id="why-gatsby" popover="auto" role="note" aria-label="Why Gatsby?" className="fixed inset-x-6 top-auto bottom-[calc(env(safe-area-inset-bottom)+72px)] m-0 ml-auto max-w-[22rem] rounded-[12px] border border-line bg-bg p-5 text-[13px] leading-5 text-ink-2 shadow-[0_12px_32px_-12px_oklch(0.2_0.01_285/0.25)] lg:right-[max(40px,calc((100vw-1120px)/2+40px))] lg:left-auto">
        It&apos;s named for Jay Gatsby, who threw the best parties on Long Island and threw every one of them for Daisy. Our Daisy is{" "}
        <a href="https://ourdaisy.com" className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
          ourdaisy.com
        </a>
        , the Santa Teresa club hub, so Gatsby exists for the students who run the clubs.
      </div>
    </div>
  );
}
