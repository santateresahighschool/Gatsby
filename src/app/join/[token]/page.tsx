import { cache } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getJoinInfo } from "@/db/join";
import { JoinForm } from "@/features/join/join-form";
import { joinMetadata, joinPitch } from "@/features/join/meta";
import { words } from "@/features/join/errors";
import { signOut } from "@/features/auth/actions";
import { SignInForm } from "@/features/auth/sign-in-form";
import { isWebmailEmail, listSignInDomains } from "@/features/auth/schools";
import { getPerson, homeFor } from "@/features/auth/session";
import { reopenPath } from "@/features/join/reopen";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/ui/button";
import { buttonVariants } from "@/ui/button-styles";
import { Wordmark } from "@/ui/wordmark";

// The page and its preview tags share one lookup.
const infoFor = cache(getJoinInfo);

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  return joinMetadata(await infoFor((await params).token));
}

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const [info, claims] = await Promise.all([infoFor(token), supabase.auth.getClaims()]);
  const email = (claims.data?.claims?.email as string | undefined) ?? "";
  const signedIn = !!claims.data?.claims;
  const person = signedIn ? await getPerson() : null;
  // A personal address can never join a student link, so say so before the form instead of after it is filled in.
  const personal = signedIn && !!info && info.kind === "student" && !info.member && !!email && (await isWebmailEmail(email));
  // Reopening the link or QR as a member has nothing to confirm: go home.
  const back = signedIn && info ? reopenPath(info.member, person, homeFor) : null;
  if (back) redirect(back);
  const sign = !signedIn && info ? await listSignInDomains() : null;
  // Google sign-ins carry the person's name; code sign-ins leave the field empty.
  const meta = (claims.data?.claims?.user_metadata ?? {}) as { full_name?: string; name?: string };
  const defaultName = meta.full_name ?? meta.name ?? "";
  return (
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)+10dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <Wordmark className="text-[28px]" />
      {!info ? (
        <div className="mt-12 flex w-full flex-col gap-6">
          <p className="text-center text-[17px] text-balance text-ink-2">{words("link_invalid")}</p>
          <Link href={person ? homeFor(person) : signedIn ? "/" : "/sign-in"} className={buttonVariants({ variant: "ink", size: "lg" })}>
            {person ? (person.role === "student" ? "Go to my shifts" : "Go to my page") : signedIn ? "Go home" : "Sign in"}
          </Link>
        </div>
      ) : (
        <div className="mt-12 flex w-full flex-col gap-6">
          <h1 className="display text-center text-[28px] leading-9">{info.name}</h1>
          {signedIn ? (
            <>
              {personal ? (
                <form action={signOut} className="flex flex-col gap-4">
                  <input type="hidden" name="next" value={`/join/${token}`} />
                  <input type="hidden" name="notice" value="personal" />
                  <p role="alert" className="text-center text-[17px] text-balance break-words text-ink-2">
                    {email} is a personal address. Use your school email to join {info.name}.
                  </p>
                  <Button type="submit" variant="ink" size="lg">
                    Use a different email
                  </Button>
                </form>
              ) : (
                <>
                  {/* The switch-email button sits under the name on screen but after Join in the Tab order. */}
                  <div className="order-2">
                    <JoinForm token={token} name={info.name} kind={info.kind} member={info.member} email={email} defaultName={defaultName} groups={info.groups} />
                  </div>
                  <form action={signOut} className="order-1 -mt-3 flex flex-col items-center gap-1">
                    <input type="hidden" name="next" value={`/join/${token}`} />
                    <p className="text-[15px] break-all text-ink-2">Joining as {email}</p>
                    <button type="submit" className="hit text-[15px] text-ink-2 underline underline-offset-2">
                      Use a different email
                    </button>
                  </form>
                </>
              )}
            </>
          ) : (
            <>
              <p className="-mt-3 text-center text-ink-2">{joinPitch(info.kind)}</p>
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
