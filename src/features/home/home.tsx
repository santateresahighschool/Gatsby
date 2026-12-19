import Link from "next/link";
import { FEATURES, type Feature } from "@/features/home/features";
import { ConsoleStage } from "@/features/home/console-stage";
import { DoorVignette, ReviewVignette, SignupsVignette } from "@/features/home/vignettes";
import { ImessagePhone } from "@/features/home/imessage-phone";
import { CanvasLogo, FreeVignette, GradesVignette, PortalVignette, StaffVignette } from "@/features/home/vignettes-more";
import { Partners } from "@/features/home/partners";
import words from "@/features/home/hero-words.module.css";
import { inkPill, pill, SiteFooter, SiteHeader, softPill, TalkLink } from "@/features/home/site-chrome";
import { cn } from "@/lib/cn";

const display = "font-medium text-[min(64px,calc((100vw-48px)/5.4))] leading-none tracking-[-0.045em] lg:text-[112px]"; // token-ok: hero display type, larger than the scale; shrinks on narrow phones so "student body" never clips
const closing = "text-[48px] leading-[1.02] font-medium tracking-[-0.04em] lg:text-[80px]"; // token-ok: closing display type
const ART: Record<string, () => React.ReactNode> = {
  signups: SignupsVignette,
  texts: ImessagePhone,
  scanning: DoorVignette,
  review: ReviewVignette,
  portal: PortalVignette,
  grades: GradesVignette,
  staff: StaffVignette,
  free: FreeVignette,
};

// The public front page (ADR 0051): a hairline header, one left edge for the headline and buttons, a console that grows past the column as it comes up, a static logo wall, then one section per feature with its own picture and walk-through.
export function Home() {
  return (
    <div className="overflow-x-clip text-base">
      <SiteHeader />
      <main className="mx-auto max-w-[1120px] px-6 lg:px-10">
        <section className="pt-24 lg:pt-32">
          <h1 aria-label="Manage your student body, ASB and school staff" className={display}>
            <span aria-hidden>Manage your</span>
            <span aria-hidden className={words.words}>
              <span className={words.word}>student body</span>
              <span className={words.word}>ASB</span>
              <span className={words.word}>school staff</span>
            </span>
          </h1>
          <p className="mt-6 max-w-[22rem] text-[20px] leading-7 text-balance text-ink-2 lg:mt-8 lg:max-w-[36rem] lg:text-[22px] lg:leading-8">Sign-ups, QR check-in, volunteer hours and Canvas grades, in one place.</p>
          <div className="mt-8 flex flex-wrap gap-3 text-[15px] lg:mt-12">
            <Link href="/start" className={cn(pill, inkPill, "h-11 px-6")}>
              Get started
            </Link>
            <TalkLink className={cn(pill, softPill, "h-11 px-6")} />
          </div>
        </section>

        <div className="mt-16 lg:mt-32">
          <ConsoleStage />
        </div>

        <div className="pt-8 lg:pt-12">
          <Partners />
        </div>

        <div className="mt-32 flex flex-col gap-24 lg:gap-32">
          {FEATURES.map((f, i) => (
            <FeatureSection key={f.id} f={f} flip={i % 2 === 1} />
          ))}
        </div>

        <section className="py-32">
          <p className={`max-w-[12ch] lg:max-w-none ${closing}`}>Run your student body on Gatsby.</p>
          <Link href="/start" className={cn(pill, inkPill, "mt-8 h-11 px-6 text-[15px]")}>
            Get started
          </Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function FeatureSection({ f, flip }: { f: Feature; flip: boolean }) {
  const Art = ART[f.id];
  return (
    <section id={f.id} aria-labelledby={`${f.id}-h`} className="grid scroll-mt-24 items-center gap-8 lg:grid-cols-2 lg:gap-16">
      <div className={flip ? "lg:order-2" : ""}>
        <h2 id={`${f.id}-h`} className="max-w-[16ch] text-[40px] leading-[1.05] font-medium tracking-[-0.035em] lg:text-[56px]">
          {f.id === "grades" ? (
            <>
              {f.title} <CanvasLogo className="inline-block h-[0.74em] w-auto align-[-0.02em]" />
            </>
          ) : (
            f.title
          )}
        </h2>
        <p className="mt-6 max-w-[34rem] text-[17px] leading-7 text-ink-2">{f.body}</p>
        <ol className="mt-8 max-w-[34rem] list-decimal space-y-3 pl-5 text-[16px] leading-6 marker:text-ink-3">
          {f.steps.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ol>
        {f.id === "free" && (
          <Link href="/pricing" className={cn(pill, softPill, "mt-8 h-11 px-6 text-[15px]")}>
            See pricing
          </Link>
        )}
      </div>
      <div className={cn("grid grid-cols-1 place-items-center overflow-hidden rounded-[16px] border border-line bg-panel", f.id === "texts" ? "h-[600px]" : "h-[320px] lg:h-[440px]")}>
        <div className="flex w-full origin-center justify-center [&>*]:shrink-0 max-[359px]:scale-[0.76] max-[399px]:scale-[0.85]">
          <Art />
        </div>
      </div>
    </section>
  );
}
