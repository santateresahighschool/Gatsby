import Link from "next/link";
import { signOut } from "@/features/auth/actions";
import { Wordmark } from "@/ui/wordmark";
import { isWebmailEmail } from "@/features/auth/schools";
import { getMe } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Not on the roster" };

// One door (ADR 0072): everyone signs in first, and this screen says what to do next when the sign-in has no school.
// Students and teachers always join through their adviser's invite link or QR, so every case points there.
const INVITE = "Student or teacher? Open the invite link or QR code from your adviser.";
const COPY: Record<string, string> = {
  pending: "is waiting for {school} to approve it. Ask an admin there, or pick another school.",
  not_on_roster: "isn't on {school} yet. Open the invite link or QR code from your adviser, or ask them to add you.",
  domain_not_allowed: `isn't on a school here. ${INVITE} Advisers start a school with their school email.`,
  disabled: "has been turned off. Ask a teacher.",
  email_already_claimed: "is already linked to another sign-in. Ask a teacher.",
  error: "couldn't be signed in. Try again.",
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ why?: string }>;
}) {
  const { why = "" } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = (data?.claims?.email as string | undefined) ?? "This account";
  // A school address no school holds yet can start its own; a personal one cannot.
  const canStart = (!why || why === "domain_not_allowed") && email.includes("@") && !(await isWebmailEmail(email));
  // A pending member has a roster row, so their school is known; anyone else gets "this school".
  const school = (await getMe())?.school?.name ?? "this school";
  const text = canStart ? "isn't on a school here yet. Adviser? Start your school now." : (COPY[why] ?? COPY.domain_not_allowed).replace("{school}", () => school);
  return (
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col justify-between px-6 pt-[calc(env(safe-area-inset-top)+25dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <div className="flex flex-col items-center gap-6 text-center">
        <Wordmark className="text-[28px]" />
        <p className="text-[17px] text-balance text-ink-2">
          <span className="font-medium break-all text-ink">{email}</span> {text}
        </p>
        {canStart && <p className="text-[17px] text-balance text-ink-2">{INVITE}</p>}
      </div>
      <div className="flex flex-col gap-2">
        {canStart && (
          <Link
            href="/start"
            className="flex h-[52px] w-full items-center justify-center rounded-sheet bg-accent font-medium text-white active:scale-[0.98]"
          >
            Start your school
          </Link>
        )}
        {why === "pending" && (
          <Link
            href="/schools"
            className="flex h-[52px] w-full items-center justify-center font-medium text-ink-2"
          >
            Pick another school
          </Link>
        )}
        <form action={signOut}>
          {why === "domain_not_allowed" && !canStart && <input type="hidden" name="again" value="1" />}
          <button
            type="submit"
            className="flex h-[52px] w-full items-center justify-center rounded-sheet border border-line bg-bg font-medium active:scale-[0.98]"
          >
            {why === "domain_not_allowed" && !canStart ? "Use your school email" : "Sign out"}
          </button>
        </form>
      </div>
    </div>
  );
}
