import Link from "next/link";
import { FEATURES } from "@/features/home/features";
import { ConsoleStage } from "@/features/home/console-stage";
import { DoorVignette, ReviewVignette, SignupsVignette, TextsVignette } from "@/features/home/vignettes";
import { CanvasLogo, FreeVignette, GradesVignette, PortalVignette, StaffVignette } from "@/features/home/vignettes-more";
import { Partners } from "@/features/home/partners";
import { Wordmark } from "@/ui/wordmark";

const pill = "hit inline-flex items-center rounded-full font-medium transition-colors";
const ink = "bg-ink text-bg hover:bg-[oklch(0.3_0.01_285)]";

const display = "font-medium text-[64px] leading-none tracking-[-0.045em] lg:text-[112px]"; // token-ok: hero display type, larger than the scale
const closing = "text-[48px] leading-[1.02] font-medium tracking-[-0.04em] lg:text-[80px]"; // token-ok: closing display type
const ART: Record<string, () => React.ReactNode> = { signups: SignupsVignette, texts: TextsVignette, scanning: DoorVignette, review: ReviewVignette, portal: PortalVignette, grades: GradesVignette, staff: StaffVignette, free: FreeVignette };
// The public front page (ADR 0051): a hairline header, one left edge for the logo, headline, buttons and console, a moving logo wall, then one section per feature with its own picture and walk-through.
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
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-[1120px] px-6 lg:px-10">
        <section className="pt-24 lg:pt-32">
          <h1 className={`max-w-[16ch] ${display}`}>Student body software for schools.</h1>
          <p className="mt-6 max-w-[22rem] text-[20px] leading-7 text-ink-2 lg:mt-8 lg:max-w-[44rem] lg:text-[22px] lg:leading-8">Sign-ups, QR check-in, volunteer hours and Canvas grades for your school&apos;s student body, all in one place.</p>
          <div className="mt-8 flex gap-3 text-[15px] lg:mt-12">
            <Link href="/start" className={`${pill} ${ink} h-11 px-6`}>
              Get started
            </Link>
            <a href="mailto:hello@antiwhisper.com" className={`${pill} h-11 bg-black/[0.05] px-6 text-ink hover:bg-black/[0.08]`}>
              Talk to us
            </a>
          </div>
        </section>

        <div className="mt-16 lg:mt-32">
          <ConsoleStage />
        </div>

        <div className="pt-8 lg:pt-12">
          <Partners />
        </div>

        <div className="mt-32 flex flex-col gap-24 lg:gap-32">
          {FEATURES.map((f, i) => {
            const Art = ART[f.id];
            return (
              <section key={f.id} id={f.id} aria-labelledby={`${f.id}-h`} className="grid scroll-mt-24 items-center gap-8 lg:grid-cols-2 lg:gap-16">
                <div className={i % 2 ? "lg:order-2" : ""}>
                  <h2 id={`${f.id}-h`} className="max-w-[16ch] text-[40px] leading-[1.05] font-medium tracking-[-0.035em] lg:text-[56px]">
                    {f.title}
                  </h2>
                  <p className="mt-6 max-w-[34rem] text-[17px] leading-7 text-ink-2">{f.body}</p>
                  <ol className="mt-8 max-w-[34rem] list-decimal space-y-3 pl-5 text-[16px] leading-6 marker:text-ink-3">
                    {f.steps.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ol>
                  {f.id === "grades" && (
                    <p className="mt-8 flex items-center gap-3 text-[15px] text-ink-2">
                      Works with <CanvasLogo height={24} />
                    </p>
                  )}
                </div>
                <div className="grid h-[320px] place-items-center overflow-hidden rounded-[16px] border border-line bg-panel lg:h-[440px]">
                  <Art />
                </div>
              </section>
            );
          })}
        </div>

        <section className="py-32">
          <p className={`max-w-[12ch] lg:max-w-none ${closing}`}>Run your student body on Gatsby.</p>
          <Link href="/start" className={`${pill} ${ink} mt-8 h-11 px-6 text-[15px]`}>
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
        Named for Jay Gatsby, who did all of it for Daisy. Our Daisy is{" "}
        <a href="https://ourdaisy.com" className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
          ourdaisy.com
        </a>
        , the Santa Teresa club hub, so Gatsby exists for the students who run them.
      </div>
    </div>
  );
}
