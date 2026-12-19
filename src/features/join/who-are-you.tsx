"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/features/auth/actions";
import { SUPPORT_EMAIL } from "@/features/schools/copy";
import { field } from "@/features/schools/timezone-field";
import { cn } from "@/lib/cn";
import { Button } from "@/ui/button";
import { buttonVariants } from "@/ui/button-styles";
import { inviteToken } from "./invite-link";

const choice = "h-16 flex-col !items-start justify-center gap-0 px-5 text-left";
const sub = "text-[15px] font-normal text-ink-2";

// The one question after a sign-in with no school: joining one, or starting one. Nobody is left to guess which button is theirs.
export function WhoAreYou({ webmail, scan = false }: { webmail: boolean; scan?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState<"join" | "start" | null>(scan ? "join" : null);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");

  function join(e: React.FormEvent) {
    e.preventDefault();
    const token = inviteToken(pasted);
    if (token) router.push(`/join/${token}`);
    else setError("That isn't a Gatsby invite link. Ask your adviser for theirs.");
  }

  return (
    <div className="flex flex-col gap-3">
      {!scan && (
        <Button variant="outline" aria-expanded={open === "join"} className={choice} onClick={() => setOpen(open === "join" ? null : "join")}>
          <span className="text-[17px]">I&apos;m a student or teacher</span>
          <span className={sub}>Join my school</span>
        </Button>
      )}
      {open === "join" && (
        <form onSubmit={join} className="flex flex-col gap-3 px-1" noValidate>
          {!scan && <p className="text-[15px] text-ink-2">Open the invite link or QR code from your ASB adviser.</p>}
          <label htmlFor="invite-link" className="px-3 text-[13px] text-ink-2">
            Paste your invite link
          </label>
          <input id="invite-link" autoFocus inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={pasted} onChange={(e) => { setPasted(e.target.value); setError(""); }} className={cn(field, "-mt-2")} />
          {error && (
            <p role="alert" className="px-3 text-[15px] text-bad">
              {error}
            </p>
          )}
          <Button type="submit" variant="ink" size="lg">
            Join
          </Button>
        </form>
      )}
      {scan ? null : webmail ? (
        <Button variant="outline" aria-expanded={open === "start"} className={choice} onClick={() => setOpen(open === "start" ? null : "start")}>
          <span className="text-[17px]">I&apos;m setting up Gatsby for my school</span>
          <span className={sub}>For ASB advisers</span>
        </Button>
      ) : (
        <Link href="/start" className={buttonVariants({ variant: "outline", className: choice })}>
          <span className="text-[17px]">I&apos;m setting up Gatsby for my school</span>
          <span className={sub}>For ASB advisers</span>
        </Link>
      )}
      {webmail && open === "start" && (
        <form action={signOut} className="flex flex-col gap-1 px-1">
          <input type="hidden" name="again" value="1" />
          <p className="pb-2 text-[15px] text-ink-2">Starting a school needs your school email.</p>
          <Button type="submit" variant="ink" size="lg">
            Use your school email
          </Button>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="hit flex h-11 items-center justify-center text-[15px] text-ink-2 underline underline-offset-2">
            No school email? Email us
          </a>
        </form>
      )}
    </div>
  );
}
