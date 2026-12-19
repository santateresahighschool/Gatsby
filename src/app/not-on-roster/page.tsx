import Link from "next/link";
import { redirect } from "next/navigation";
import { landing } from "@/features/auth/claim";
import { getMe } from "@/features/auth/session";
import { signOut } from "@/features/auth/actions";
import { Wordmark } from "@/ui/wordmark";
import { isWebmailEmail, listSchoolChoices } from "@/features/auth/schools";
import { CLAIMED } from "@/features/join/errors";
import { rosterWhy, type RosterWhy } from "@/features/auth/email";
import { WhoAreYou } from "@/features/join/who-are-you";
import { createClient } from "@/lib/supabase/server";
import { buttonVariants } from "@/ui/button-styles";

export const metadata = { title: "Welcome to Gatsby" };

// One door (ADR 0072): everyone signs in first. A sign-in with no school gets the fork "joining or starting?"; the other reasons keep one message and one next step.
const COPY: Partial<Record<RosterWhy, string>> = {
  pending: "Waiting for your adviser to say yes. Tell them you joined, then tap Check again.",
  disabled: "This account has been turned off. Ask your ASB adviser.",
  email_already_claimed: CLAIMED,
  not_a_member: "That email isn't part of a school here. Use your school email.",
  error: "Couldn't sign you in. Try again.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ why?: string }>;
}) {
  const { why: raw = "" } = await searchParams;
  const why = rosterWhy(raw);
  // A stale tab or the back button can bring someone who is already on the roster here; they belong on their home, not on the new-person fork.
  if ((await getMe())?.person.status === "active") {
    const home = await landing();
    if (!home.includes("/not-on-roster")) redirect(home);
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? "";
  const fork = why === "fork";
  const scan = why === "scan";
  const webmail = fork && !!email && (await isWebmailEmail(email));
  // "Pick another school" only does something for a login with more than one school; with one it bounces straight back here.
  const several = why === "pending" && (await listSchoolChoices()).length > 1;
  const swap = (
    <form action={signOut}>
      <input type="hidden" name="again" value="1" />
      <button type="submit" className="hit text-[15px] text-ink-2 underline underline-offset-2">
        Use a different email
      </button>
    </form>
  );
  return (
    <main className="student mx-auto flex min-h-dvh max-w-[430px] flex-col px-6 pt-[calc(env(safe-area-inset-top)+12dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <div className="flex flex-col items-center gap-3 text-center">
        <Wordmark className="mb-6 text-[28px]" />
        {fork && <h1 className="display text-[28px] leading-9">Welcome to Gatsby</h1>}
        {email && <p className="text-[17px] break-all text-ink-2">{email}</p>}
        {fork ? swap : <p className="mt-3 text-[17px] text-balance text-ink-2">{scan ? "You're not on the list yet. Open the join link or QR from your adviser, then scan again." : COPY[why]}</p>}
      </div>
      <div className="mt-8 flex flex-col gap-2">
        {fork ? (
          <WhoAreYou webmail={webmail} />
        ) : scan ? (
          <>
            <WhoAreYou webmail={false} scan />
            <div className="flex justify-center">{swap}</div>
          </>
        ) : (
          <>
            {(why === "pending" || why === "error" || why === "email_already_claimed") && (
              <Link href="/sign-in" className={buttonVariants({ variant: "ink", size: "lg" })}>
                {why === "pending" ? "Check again" : why === "error" ? "Try again" : "Sign in the other way"}
              </Link>
            )}
            {several && (
              <Link href="/schools" className="flex h-[52px] w-full items-center justify-center font-medium text-ink-2">
                Pick another school
              </Link>
            )}
            <div className="flex justify-center">{swap}</div>
          </>
        )}
      </div>
    </main>
  );
}
