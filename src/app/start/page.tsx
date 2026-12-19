import Link from "next/link";
import { redirect } from "next/navigation";
import { landing } from "@/features/auth/claim";
import { getMe } from "@/features/auth/session";
import { signOut } from "@/features/auth/actions";
import { isWebmailEmail } from "@/features/auth/schools";
import { StartForm } from "@/features/schools/start-form";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/ui/button";
import { Wordmark } from "@/ui/wordmark";

export const metadata = { title: "Start a school" };

// One screen for an advisor: the school's name and timezone, one tick, one button. A personal address is sent back to sign in with a school one.
export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? "";
  const webmail = !email || (await isWebmailEmail(email));
  // A personal address a school already added belongs on that school's home, not on a screen about starting one.
  if (email && webmail && (await getMe())) redirect(await landing());
  return (
    <main className="student mx-auto flex h-dvh max-w-[430px] flex-col justify-between px-6 pt-[calc(env(safe-area-inset-top)+20dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <div className="flex flex-col gap-8">
        <Link href="/" aria-label="Gatsby home" className="mx-auto">
          <Wordmark className="text-[28px]" />
        </Link>
        {webmail ? (
          <p className="text-center text-[17px] text-ink-2">
            {email ? <span className="font-medium text-ink">{email}</span> : "This account"} isn&apos;t on a school here. Ask your school&apos;s Gatsby admin to add it, or sign in with your school email.
          </p>
        ) : (
          <>
            <h1 className="display text-center text-[28px] leading-9">Start your school</h1>
            <StartForm domain={email.split("@").pop() ?? ""} from={from} />
          </>
        )}
      </div>
      <form action={signOut}>
        <Button type="submit" variant="quiet" size="lg">
          Use a different email
        </Button>
      </form>
    </main>
  );
}
