import Link from "next/link";
import { redirect } from "next/navigation";
import { getJoinInfo } from "@/db/join";
import { JoinForm } from "@/features/join/join-form";
import { words } from "@/features/join/errors";
import { signOut } from "@/features/auth/actions";
import { SignInForm } from "@/features/auth/sign-in-form";
import { listSignInDomains } from "@/features/auth/schools";
import { getPerson, homeFor } from "@/features/auth/session";
import { reopenPath } from "@/features/join/reopen";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/ui/button";
import { Wordmark } from "@/ui/wordmark";

export const metadata = { title: "Join" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const [info, claims] = await Promise.all([getJoinInfo(token), supabase.auth.getClaims()]);
  const signedIn = !!claims.data?.claims;
  // Reopening the link or QR as a member has nothing to confirm: go home.
  const back = signedIn && info ? reopenPath(info.member, await getPerson(), homeFor) : null;
  if (back) redirect(back);
  const sign = !signedIn && info ? await listSignInDomains() : null;
  const email = (claims.data?.claims?.email as string | undefined) ?? "";
  // Google sign-ins carry the person's name; code sign-ins leave the field empty.
  const meta = (claims.data?.claims?.user_metadata ?? {}) as { full_name?: string; name?: string };
  const defaultName = meta.full_name ?? meta.name ?? "";
  return (
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)+10dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <Wordmark className="text-[28px]" />
      {!info ? (
        <div className="mt-12 flex w-full flex-col gap-6">
          <p className="text-center text-[17px] text-balance text-ink-2">{words("link_invalid")}</p>
          <Link href="/sign-in" className="contents">
            <Button variant="ink" size="lg" tabIndex={-1}>
              Sign in
            </Button>
          </Link>
        </div>
      ) : (
        <div className="mt-12 flex w-full flex-col gap-6">
          <h1 className="display text-center text-[28px] leading-9">{info.name}</h1>
          {signedIn ? (
            <>
              <form action={signOut} className="-mt-3 flex flex-col items-center gap-1">
                <input type="hidden" name="next" value={`/join/${token}`} />
                <p className="text-[15px] break-all text-ink-2">Joining as {email}</p>
                <button type="submit" className="hit text-[15px] text-ink-2 underline underline-offset-2">
                  Use a different email
                </button>
              </form>
              <JoinForm token={token} name={info.name} kind={info.kind} member={info.member} email={email} defaultName={defaultName} groups={info.groups} />
            </>
          ) : (
            <>
              <p className="-mt-3 text-center text-ink-2">Sign up for volunteer shifts and track your hours.</p>
              <SignInForm embedded initialEmail="" initialStep="email" initialNotice={null} next={`/join/${token}`} domains={sign?.domains ?? []} shapes={sign?.shapes ?? {}} />
              <p className="text-center text-[13px] leading-5 text-ink-3">
                By continuing, you agree to the{" "}
                <Link href="/terms" className="-my-3 inline-block py-3 underline underline-offset-2">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="-my-3 inline-block py-3 underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
