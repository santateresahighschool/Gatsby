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

// Google Cloud authorizes exact origins and has no wildcard, so a school's own address (sths.ourgatsby.com) is never one of them and would answer 403 after the Google-branded button was already drawn. NEXT_PUBLIC_GIS_ORIGINS, when set, lists the authorized origins. Unset, the root domain, its www, and localhost count as authorized, and with no root domain at all (a bare run or a preview) every origin does.
function originAllowed(): boolean {
  const env = process.env.NEXT_PUBLIC_GIS_ORIGINS;
  const { origin, host, hostname } = window.location;
  if (env) return env.split(",").map((o) => o.trim()).includes(origin);
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.toLowerCase();
  if (!root) return true;
  return host === root || host === `www.${root}` || hostname === "localhost";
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
    let gisRef: Gis | undefined;
    let drawn = 0;
    let resize: ReturnType<typeof setTimeout> | undefined;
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
      gisRef = gis;
      draw();
    }

    // The button is drawn at a fixed pixel width, so a rotation, zoom or split view draws it again at the new width.
    function draw() {
      const width = Math.round(el!.clientWidth);
      if (!gisRef || !width) return;
      drawn = width;
      gisRef.accounts.id.renderButton(el!, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "pill",
        logo_alignment: "left",
        width: Math.min(400, width),
      });
    }
    const observer = new ResizeObserver(() => {
      clearTimeout(resize);
      resize = setTimeout(() => {
        if (live && !failed && Math.round(el.clientWidth) !== drawn) draw();
      }, 150);
    });
    observer.observe(el);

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
      clearTimeout(resize);
      observer.disconnect();
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, [router]);

  if (state === "failed") return <div className="enter-fade">{fallback}</div>;
  return (
    <>
      <div ref={slot} className="flex h-11 min-h-11 w-full items-center justify-center overflow-hidden rounded-full" />
      <noscript>{fallback}</noscript>
    </>
  );
}
