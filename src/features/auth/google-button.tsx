"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { signInWithIdToken } from "./id-token";
import { makeNonce } from "./nonce";
import { emailFromCredential, fallbackUrl } from "./google-error";

const SRC = "https://accounts.google.com/gsi/client";
const GIVE_UP_MS = 3000;

type Credential = { credential: string };
type Gis = {
  accounts: {
    id: {
      initialize: (config: { client_id: string; callback: (r: Credential) => void; nonce: string; use_fedcm_for_prompt: boolean }) => void;
      renderButton: (el: HTMLElement, options: Record<string, string | number>) => void;
    };
  };
};
declare global {
  interface Window {
    google?: Gis;
  }
}

function loadGis(): Promise<Gis> {
  return new Promise((resolve, reject) => {
    if (window.google) return resolve(window.google);
    const script = document.createElement("script");
    script.src = SRC;
    script.async = true;
    script.onload = () => (window.google ? resolve(window.google) : reject(new Error("gis")));
    script.onerror = () => reject(new Error("gis"));
    document.head.append(script);
  });
}

// NEXT_PUBLIC_GIS_ORIGINS lists the origins Google Cloud has authorized; unset means every origin is treated as authorized.
function originAllowed(): boolean {
  const env = process.env.NEXT_PUBLIC_GIS_ORIGINS;
  if (!env) return true;
  return env.split(",").map((o) => o.trim()).includes(window.location.origin);
}

// Google's own button, so the account chooser names this site instead of the Supabase project. The redirect flow stays as the fallback when Google's script does not load or the origin is not authorized.
export function GoogleButton({ fallback, onMiss, next }: { fallback: ReactNode; onMiss: () => void; next?: string | null }) {
  const slot = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const onMissRef = useRef(onMiss);
  const nextRef = useRef(next);
  useEffect(() => {
    onMissRef.current = onMiss;
    nextRef.current = next;
  });
  const [state, setState] = useState<"loading" | "ready" | "failed">(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? "loading" : "failed",
  );

  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    const el = slot.current;
    if (!clientId || !el) return;
    let live = true;
    let failed = false;
    // Google's popup has no cancel or error callback, so a popup closed without a credential (a cancel, or a school's block page) shows up as focus coming back with nothing after it.
    let opened = false;
    let answered = false;
    let miss: ReturnType<typeof setTimeout> | undefined;
    const onBlur = () => {
      if (el.contains(document.activeElement)) {
        opened = true;
        answered = false;
      }
    };
    const onFocus = () => {
      if (!opened) return;
      opened = false;
      clearTimeout(miss);
      miss = setTimeout(() => {
        if (live && !answered) onMissRef.current();
      }, 1500);
    };
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    const fail = () => {
      failed = true;
      if (live) setState("failed");
    };
    const timer = setTimeout(() => {
      if (live) fail();
    }, GIVE_UP_MS);

    // Every attempt gets its own nonce: each credential is used once, so the button is armed again after each one.
    async function arm(gis: Gis) {
      const nonce = await makeNonce();
      if (!live || failed) return;
      gis.accounts.id.initialize({
        client_id: clientId!,
        nonce: nonce.hashed,
        use_fedcm_for_prompt: true,
        callback: async ({ credential }) => {
          answered = true;
          try {
            const { to } = await signInWithIdToken(credential, nonce.raw, nextRef.current);
            if (to.startsWith("http")) window.location.assign(to);
            else router.replace(to);
          } catch {
            router.replace(fallbackUrl("failed", emailFromCredential(credential), nextRef.current));
          } finally {
            if (live) arm(gis).catch(() => {});
          }
        },
      });
      gis.accounts.id.renderButton(el!, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "pill",
        logo_alignment: "left",
        width: Math.min(400, Math.round(el!.clientWidth)),
      });
    }

    Promise.resolve()
      .then(() => {
        if (!originAllowed()) throw new Error("origin");
        return loadGis();
      })
      .then(async (gis) => {
        if (!live || failed) return;
        await arm(gis);
        if (!live || failed) return;
        clearTimeout(timer);
        setState("ready");
      })
      .catch(() => {
        clearTimeout(timer);
        fail();
      });
    return () => {
      live = false;
      clearTimeout(timer);
      clearTimeout(miss);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);

  if (state === "failed") return fallback;
  return (
    <>
      <div ref={slot} className="flex h-10 w-full items-center justify-center overflow-hidden rounded-full" />
      <noscript>{fallback}</noscript>
    </>
  );
}
