// The front page's safety block: the lock as its anchor, then three plain promises. Each one is true of the running system (privacy policy and student data page say the same).
import Link from "next/link";
import { LockMark } from "./lock-mark";

const box = "flex flex-col rounded-[16px] border border-line bg-panel p-8";
const title = "text-[20px] leading-7 font-medium tracking-[-0.01em]";
const body = "mt-3 text-[15px] leading-6 text-ink-2";

export function Safety() {
  return (
    <section id="safety" aria-labelledby="safety-h" className="scroll-mt-24">
      <div className="flex flex-col items-center text-center">
        <LockMark className="h-24 w-auto text-ink lg:h-28" />
        <h2 id="safety-h" className="mt-8 max-w-[18ch] text-[40px] leading-[1.05] font-medium tracking-[-0.035em] text-balance lg:text-[56px]">
          We&rsquo;re committed to student privacy.
        </h2>
      </div>
      <div className="mt-12 grid gap-4 lg:mt-16 lg:grid-cols-3">
        <div className={box}>
          <h3 className={title}>Encrypted everywhere</h3>
          <p className={body}>Data is encrypted in transit and at rest, and sign-in needs no password, so there is none to steal.</p>
        </div>
        <div className={box}>
          <h3 className={title}>Locked to each school</h3>
          <p className={body}>Access rules inside the database check every row before it is read, so a student sees only their own hours and one school never sees another&rsquo;s.</p>
        </div>
        <div className={box}>
          <h3 className={title}>Yours, never sold</h3>
          <p className={body}>
            Records belong to the school, are never sold or used for ads, and are deleted when the school asks.{" "}
            <Link href="/student-data" className="font-medium text-ink underline decoration-line underline-offset-2 hover:decoration-ink">
              Our student data commitments
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
