import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CARDS, MORE } from "@/features/home/features";
import { DoorVignette, GradesVignette, HoursVignette, ReviewVignette, ScheduleVignette, SignupsVignette } from "@/features/home/vignettes";
import { Partners } from "@/features/home/partners";
import { Wordmark } from "@/ui/wordmark";

const pill = "hit inline-flex items-center rounded-full font-medium transition-colors";
const ink = "bg-ink text-bg hover:bg-[oklch(0.3_0.01_285)]";

const ART: Record<string, () => React.ReactNode> = { signups: SignupsVignette, door: DoorVignette, review: ReviewVignette, hours: HoursVignette, grades: GradesVignette, scheduling: ScheduleVignette };
// The owner's team has worked with these organizations (owner's call, ADR 0038); names only, no claim that they use Gatsby.
const STEPS = [
  ["signups", "Sign up"],
  ["door", "Check in"],
  ["review", "Review"],
  ["grades", "Grade"],
] as const;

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
        <section className="pt-16 lg:pt-[120px]">
          <h1 className="text-[40px] leading-[1.08] font-medium tracking-[-0.03em] lg:text-[60px] lg:leading-[1.05]">
            Throw the party. <br className="max-sm:hidden" />
            We&apos;ll keep the list.
          </h1>
          <p className="mt-5 max-w-[36rem] text-[17px] leading-7 text-ink-2">
            Gatsby runs sign-ups, check-in and hours for schools and organizations, so nobody retypes a clipboard into a spreadsheet again.
          </p>
          <div className="mt-9 flex gap-3 text-[15px]">
            <Link href="/sign-in" className={`${pill} ${ink} h-10 px-5`}>
              Get started
            </Link>
            <a href="mailto:hello@antiwhisper.com" className={`${pill} h-10 bg-black/[0.05] px-5 text-ink hover:bg-black/[0.08]`}>
              Talk to us
            </a>
          </div>
        </section>

        <div className="mt-16 w-[760px] rounded-[16px] border border-line bg-panel p-2 lg:mt-20 lg:w-full lg:p-3">
          <Image src="/home/console.png" width={2560} height={1520} alt="The Gatsby console listing shifts and who signed up" priority sizes="(min-width: 1024px) 1040px, 760px" className="h-auto w-full rounded-[10px] border border-line" />
        </div>

        <Partners />

        <section aria-labelledby="everything" className="mt-24 lg:mt-32">
          <h2 id="everything" className="max-w-[56rem] text-[28px] leading-[1.1] font-medium tracking-[-0.025em] lg:text-[40px]">
            From the sign-up to the grade book.
            <span className="block text-ink-3">One list follows every guest through the night.</span>
          </h2>
          <ol className="mt-12 flex items-center gap-2 text-[15px] sm:gap-3 font-medium text-ink-2">
            {STEPS.map(([id, label], i) => (
              <li key={id} className="contents">
                {i > 0 && <span aria-hidden className="h-px min-w-2 flex-1 bg-line" />}
                <a href={`#${id}`} className="flex h-11 shrink-0 items-center gap-2 hover:text-ink">
                  <span aria-hidden className="size-1.5 rounded-full bg-ink-3 max-sm:hidden" />
                  {label}
                </a>
              </li>
            ))}
          </ol>
          <div className="mt-6 grid gap-4 min-[680px]:grid-cols-2 lg:grid-cols-3">
            {CARDS.map((f) => {
              const Art = ART[f.id];
              return (
                <article key={f.id} id={f.id} className="flex scroll-mt-24 flex-col overflow-hidden rounded-[16px] border border-line bg-panel">
                  <div className="grid h-[236px] place-items-center overflow-hidden">
                    <Art />
                  </div>
                  <div className="flex flex-1 items-end gap-4 px-5 pb-5">
                    <p className="flex-1 self-start text-[15px] leading-[22px] text-ink-2">
                      <strong className="font-medium text-ink">{f.title}</strong> {f.body}
                    </p>
                    <Link href="/sign-in" aria-label={`Get started with ${f.title.replace(".", "").toLowerCase()}`} className="group grid size-11 shrink-0 place-items-center">
                      <span className="grid size-8 place-items-center rounded-full border border-line bg-bg text-ink-2 transition-colors group-hover:text-ink">
                        <ArrowRight size={15} strokeWidth={1.75} />
                      </span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-3">
            {MORE.map((f) => (
              <p key={f.id} className="text-[15px] leading-[22px] text-ink-2">
                <strong className="font-medium text-ink">{f.title}</strong> {f.body}
              </p>
            ))}
          </div>
        </section>

        <section className="py-24 lg:py-32">
          <p className="text-[40px] leading-[1.05] font-medium tracking-[-0.03em] lg:text-[56px]">See you at the party.</p>
          <Link href="/sign-in" className={`${pill} ${ink} mt-8 h-10 px-5 text-[15px]`}>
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
          <button type="button" popoverTarget="why-gatsby" className="min-h-11 py-3 hover:text-ink">
            Why Gatsby?
          </button>
        </div>
      </footer>
      <div id="why-gatsby" popover="auto" className="fixed inset-x-6 top-auto bottom-[calc(env(safe-area-inset-bottom)+72px)] m-0 ml-auto max-w-[22rem] rounded-[12px] border border-line bg-bg p-5 text-[13px] leading-5 text-ink-2 shadow-[0_12px_32px_-12px_oklch(0.2_0.01_285/0.25)] lg:right-[max(40px,calc((100vw-1120px)/2+40px))] lg:left-auto">
        It&apos;s named for Jay Gatsby, who threw the best parties on Long Island and threw every one of them for Daisy. Our Daisy is{" "}
        <a href="https://ourdaisy.com" className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
          ourdaisy.com
        </a>
        , the Santa Teresa club hub, so Gatsby exists for the students who run the clubs.
      </div>
    </div>
  );
}
