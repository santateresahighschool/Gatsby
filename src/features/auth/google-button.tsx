"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { signInWithIdToken } from "./id-token";
import { makeNonce } from "./nonce";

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

// Google's own button, so the account chooser names this site instead of the Supabase project. The redirect flow stays as the fallback when Google's script does not load.
export function GoogleButton({ fallback }: { fallback: ReactNode }) {
  const slot = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [state, setState] = useState<"loading" | "ready" | "failed">(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ? "loading" : "failed",
  );

  useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    const el = slot.current;
    if (!clientId || !el) return;
    let live = true;
    const timer = setTimeout(() => live && setState((s) => (s === "ready" ? s : "failed")), GIVE_UP_MS);
    (async () => {
      try {
        const [gis, nonce] = await Promise.all([loadGis(), makeNonce()]);
        if (!live) return;
        gis.accounts.id.initialize({
          client_id: clientId,
          nonce: nonce.hashed,
          use_fedcm_for_prompt: true,
          callback: async ({ credential }) => {
            const { to } = await signInWithIdToken(credential, nonce.raw);
            router.replace(to);
          },
        });
        gis.accounts.id.renderButton(el, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "left",
          width: Math.min(400, el.clientWidth),
        });
        clearTimeout(timer);
        setState("ready");
      } catch {
        if (live) setState("failed");
      }
    })();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [router]);

  if (state === "failed") return fallback;
  return (
    <>
      <div ref={slot} className="flex h-[52px] w-full items-center justify-center" />
      <noscript>{fallback}</noscript>
    </>
  );
}
