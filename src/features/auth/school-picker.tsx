import { Check } from "lucide-react";
import Link from "next/link";
import { Button } from "@/ui/button";
import { Wordmark } from "@/ui/wordmark";
import { pickSchool, signOut } from "./actions";
import { isWebmailEmail, type SchoolChoice } from "./schools";
import { getMe } from "./session";
import { createClient } from "@/lib/supabase/server";

// The picker and the switcher are one list: a login in several schools, or on a domain several schools share, picks here.
export async function SchoolPicker({ schools }: { schools: SchoolChoice[] }) {
  // Only staff on a school address can start a school, so students and webmail logins never see the link (#42).
  const me = await getMe();
  const email = String((await (await createClient()).auth.getClaims()).data?.claims?.email ?? "");
  const canStart = me?.person.role === "staff" && email.includes("@") && !(await isWebmailEmail(email));
  return (
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col justify-between px-6 pt-[calc(env(safe-area-inset-top)+25dvh)] pb-[calc(env(safe-area-inset-bottom)+32px)]">
      <div className="flex flex-col items-center gap-6">
        <Wordmark />
        <h1 className="text-[17px] text-ink-2">Pick your school</h1>
        <ul className="flex w-full flex-col gap-2">
          {schools.map((s) => (
            <li key={s.id}>
              <form action={pickSchool.bind(null, s.id)}>
                <Button type="submit" variant="outline" size="lg" className="justify-between">
                  {s.name}
                  {s.active && <Check size={18} strokeWidth={1.5} aria-label="Current school" className="text-ink-3" />}
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-2">
        {canStart && (
          <Link href="/start" className="flex h-[52px] w-full items-center justify-center font-medium text-ink-2">
            Start a school
          </Link>
        )}
        <form action={signOut}>
          <Button type="submit" variant="quiet" size="lg">
            Sign out
          </Button>
        </form>
      </div>
    </div>
  );
}
