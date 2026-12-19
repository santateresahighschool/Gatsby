import Link from "next/link";
import { redirect } from "next/navigation";
import { landing } from "@/features/auth/claim";
import { getMe } from "@/features/auth/session";
import { signOut } from "@/features/auth/actions";
import { Wordmark } from "@/ui/wordmark";
import { isWebmailEmail, listSchoolChoices } from "@/features/auth/schools";
import { WhoAreYou } from "@/features/join/who-are-you";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/ui/button";

export const metadata = { title: "Welcome to Gatsby" };

// One door (ADR 0072): everyone signs in first. A sign-in with no school gets the fork "joining or starting?"; the other reasons keep one message and one next step.
const COPY: Record<string, string> = {
  pending: "You're in line. Your adviser approves new people in Settings. Come back and tap Check again.",
  disabled: "This account has been turned off. Ask your ASB adviser.",
  email_already_claimed: "You signed in a different way before. Go back and use Continue with Google if you used a code last time, or the code if you used Google.",
  error: "Couldn't sign you in. Try again.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ why?: string }>;
}) {
  const { why = "" } = await searchParams;
  // A stale tab or the back button can bring someone who is already on the roster here; they belong on their home, not on the new-person fork.
  if ((await getMe())?.person.status === "active") {
    const home = await landing();
    if (!home.includes("/not-on-roster")) redirect(home);
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? "";
  const fork = !COPY[why];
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
        {fork ? swap : <p className="mt-3 text-[17px] text-balance text-ink-2">{COPY[why]}</p>}
      </div>
      <div className="mt-8 flex flex-col gap-2">
        {fork ? (
          <WhoAreYou webmail={webmail} />
        ) : (
          <>
            {why === "pending" && (
              <Link href="/sign-in" className="contents">
                <Button variant="ink" size="lg" tabIndex={-1}>
                  Check again
                </Button>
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
