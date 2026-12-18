import Image from "next/image";
import Link from "next/link";
import { FEATURES } from "@/features/home/features";
import { Wordmark } from "@/ui/wordmark";

const pill = "hit inline-flex items-center rounded-full font-medium transition-colors";
const ink = "bg-ink text-bg hover:bg-[oklch(0.3_0.01_285)]";

// The public front page, laid out like linear.app: a hairline header, one left edge shared by the logo, the headline, the buttons and the console frame, then one section per capability.
export function Home() {
  const shown = FEATURES.filter((f) => f.shot);
  const listed = FEATURES.filter((f) => !f.shot);
  return (
    <div className="overflow-x-clip text-base">
      <header className="sticky top-0 z-10 border-b border-line bg-bg/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <nav className="mx-auto flex h-[63px] max-w-[1120px] items-center justify-between px-6 lg:px-10">
          <Link href="/" aria-label="Gatsby home" className="flex h-11 items-center">
            <Wordmark className="text-[20px]" />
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
            Sign-ups that know <br className="max-sm:hidden" />
            who showed up.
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

        <div className="mt-24 flex flex-col gap-24 lg:mt-32 lg:gap-32">
          {shown.map((f) => (
            <section key={f.id} aria-labelledby={f.id} className="grid items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
              <div>
                <h2 id={f.id} className="display text-[28px] leading-9 tracking-[-0.02em] lg:text-[32px] lg:leading-10">
                  {f.title}
                </h2>
                <p className="mt-3 max-w-[28rem] text-[17px] leading-7 text-ink-2">{f.body}</p>
              </div>
              <div className="rounded-[16px] border border-line bg-panel p-2 lg:p-3">
                <Image src={f.shot!.src} width={f.shot!.width} height={f.shot!.height} alt={f.shot!.alt} sizes="(min-width: 1024px) 620px, 100vw" className="mx-auto h-auto max-h-[480px] w-auto max-w-full rounded-[10px] border border-line" />
              </div>
            </section>
          ))}
        </div>

        <div className="mt-24 lg:mt-32">
          {listed.map((f) => (
            <section key={f.id} aria-labelledby={f.id} className="grid gap-2 border-t border-line py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
              <h2 id={f.id} className="text-[20px] leading-7 font-semibold tracking-[-0.01em]">
                {f.title}
              </h2>
              <p className="max-w-[36rem] text-[17px] leading-7 text-ink-2">{f.body}</p>
            </section>
          ))}
        </div>

        <p className="display py-24 text-[48px] leading-[1] tracking-[-0.04em] lg:py-40 lg:text-[112px]">Retire the clipboard.</p>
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
        </div>
      </footer>
    </div>
  );
}
