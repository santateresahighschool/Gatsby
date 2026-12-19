import Link from "next/link";
import { redirect } from "next/navigation";
import { landing } from "@/features/auth/claim";
import { getMe } from "@/features/auth/session";
import { signOut } from "@/features/auth/actions";
import { isWebmailEmail } from "@/features/auth/schools";
import { StartForm } from "@/features/schools/start-form";
import { SUPPORT_EMAIL } from "@/features/schools/copy";
import { guessSchoolName } from "@/lib/school-address";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/ui/button";
import { Wordmark } from "@/ui/wordmark";

export const metadata = { title: "Start a school" };

// One screen for an advisor: the school's name and timezone, one tick, one button. A personal address gets a way back to sign in with a school one, or a request to add its school by hand.
export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? "";
  const next = /^[a-z0-9-]{1,80}$/.test(from ?? "") ? `/start?from=${from}` : "/start";
  // Signed out, the adviser who came to start a school signs in first and lands back here.
  if (!email) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  const webmail = await isWebmailEmail(email);
  // Someone a school already added belongs on that school's home, not on a screen about starting one. An admin may still start another school.
  const me = await getMe();
  if (me?.person.status === "active" && (webmail || !me.person.is_admin)) redirect(await landing());
  const domain = email.split("@").pop() ?? "";
  const ask = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Add my school to Gatsby")}&body=${encodeURIComponent(`My school is: \nMy email is: ${email}\n`)}`;
  return (
    <main className="student mx-auto flex h-dvh max-w-[430px] flex-col justify-between px-6 pt-[calc(env(safe-area-inset-top)+20dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <div className="flex flex-col gap-8">
        <Link href="/" aria-label="Gatsby home" className="mx-auto">
          <Wordmark className="text-[28px]" />
        </Link>
        {webmail ? (
          <p className="text-center text-[17px] text-ink-2">
            <span className="font-medium break-all text-ink">{email}</span> is a personal address, so it can&apos;t start a school. Sign in with your school email, or email us if your school has none.
          </p>
        ) : (
          <>
            <h1 className="display text-center text-[28px] leading-9">Start your school</h1>
            <StartForm domain={domain} placeholder={guessSchoolName(domain)} from={from} />
          </>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <form action={signOut}>
          <input type="hidden" name="next" value={next} />
          <Button type="submit" variant={webmail ? "ink" : "quiet"} size="lg">
            {webmail ? "Use your school email" : "Use a different email"}
          </Button>
        </form>
        {webmail && (
          <a href={ask} className="hit flex h-11 items-center justify-center text-[15px] text-ink-2 underline underline-offset-2">
            Email us
          </a>
        )}
      </div>
    </main>
  );
}
