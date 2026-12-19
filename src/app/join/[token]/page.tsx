import Link from "next/link";
import { getJoinInfo } from "@/db/join";
import { JoinForm } from "@/features/join/join-form";
import { words } from "@/features/join/errors";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/ui/button";
import { Wordmark } from "@/ui/wordmark";

export const metadata = { title: "Join" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const [info, claims] = await Promise.all([getJoinInfo(token), supabase.auth.getClaims()]);
  const signedIn = !!claims.data?.claims;
  return (
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)+25dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <Wordmark className="text-[28px]" />
      {!info ? (
        <p className="mt-12 text-center text-[17px] text-ink-2">{words("link_invalid")}</p>
      ) : (
        <div className="mt-12 flex w-full flex-col gap-6">
          <h1 className="display text-center text-[28px] leading-9">{info.name}</h1>
          {signedIn ? (
            <JoinForm token={token} name={info.name} kind={info.kind} member={info.member} />
          ) : (
            <>
              <p className="-mt-3 text-center text-ink-2">{info.kind === "student" ? "Students sign in with a school email." : "Staff sign in with a school email."}</p>
              <Link href={`/sign-in?next=${encodeURIComponent(`/join/${token}`)}`} className="contents">
                <Button variant="ink" size="lg" tabIndex={-1}>
                  Sign in to join
                </Button>
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
