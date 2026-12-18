import { signOut } from "@/features/auth/actions";
import { Wordmark } from "@/ui/wordmark";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Not on the roster" };

const COPY: Record<string, string> = {
  pending: "isn't approved yet. Ask a teacher to approve your account.",
  disabled: "has been turned off. Ask a teacher.",
  email_already_claimed: "is already linked to another sign-in. Ask a teacher.",
  error: "couldn't be signed in. Try again.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ why?: string }> }) {
  const { why = "" } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? "This account";
  const text = why === "not_on_roster" || why === "domain_not_allowed" || !COPY[why] ? "isn't on the roster. Sign in with your school email." : COPY[why];
  return (
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col justify-between px-6 pt-[calc(env(safe-area-inset-top)+25dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <div className="flex flex-col items-center gap-6 text-center">
        <Wordmark className="text-[30px]" />
        <p className="text-[17px] text-balance text-ink-2">
          <span className="font-medium break-all text-ink">{email}</span> {text}
        </p>
      </div>
      <form action={signOut}>
        <button type="submit" className="flex h-[52px] w-full items-center justify-center rounded-sheet border border-line bg-bg font-medium active:scale-[0.98]">
          Sign out
        </button>
      </form>
    </div>
  );
}
