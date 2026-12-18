import Link from "next/link";
import { Wordmark } from "@/ui/wordmark";
import { NextUp, type FrontShift } from "./next-up";
import { PickProvider } from "./pick";
import { SignInForm } from "./sign-in-form";

const STEPS = [
  ["Sign up", "Pick a shift at a school event."],
  ["Check in", "Scan the code at the door."],
  ["Hours confirmed", "The Activities Director reviews attendance."],
  ["Hours count", "Confirmed hours go to ASB grades for students and to stipends for staff."],
];

// The public front page: what Gatsby is for, how it works, and sign-in, readable without an account.
export function SignIn({
  shifts,
  initialEmail,
  initialStep,
  initialNotice,
  next,
}: {
  shifts: FrontShift[];
  initialEmail: string;
  initialStep: "email" | "code";
  initialNotice: "blocked" | "failed" | null;
  next: string;
}) {
  return (
    <PickProvider>
      <div className="student mx-auto flex min-h-dvh max-w-[430px] flex-col px-6 pt-[calc(env(safe-area-inset-top)+48px)] pb-[calc(env(safe-area-inset-bottom)+24px)] lg:max-w-[960px] lg:px-0">
        <main className="flex flex-1 flex-col gap-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-24">
          <div className="flex flex-col gap-6">
            <Wordmark className="self-center text-[30px] lg:self-start" />
            <div className="flex flex-col gap-3">
              <h1 className="display text-[22px] leading-7">Volunteer shifts and hours for Santa Teresa High School ASB</h1>
              <p className="text-[17px] leading-6 text-ink-2">
                Gatsby is where students and staff sign up for shifts at school events, check in at the door, and have their confirmed hours counted toward ASB grades and staff stipends.
              </p>
            </div>
            <SignInForm initialEmail={initialEmail} initialStep={initialStep} initialNotice={initialNotice} next={next} />
          </div>
          <div className="flex flex-col gap-10">
            <NextUp shifts={shifts} />
            <section aria-labelledby="how">
              <h2 id="how" className="mb-1 text-xs font-medium text-ink-3">
                How it works
              </h2>
              <ul>
                {STEPS.map(([title, text]) => (
                  <li key={title} className="border-b border-line py-3 last:border-b-0">
                    <p className="font-medium text-ink">{title}</p>
                    <p className="text-ink-2">{text}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </main>
        <footer className="mt-12 flex flex-wrap items-center justify-center gap-x-5 text-[15px] text-ink-2">
          <span className="basis-full pt-3 text-center">Santa Teresa High School ASB</span>
          <Link href="/privacy" className="py-3 hover:text-ink">
            Privacy Policy
          </Link>
          <Link href="/terms" className="py-3 hover:text-ink">
            Terms
          </Link>
        </footer>
      </div>
    </PickProvider>
  );
}
