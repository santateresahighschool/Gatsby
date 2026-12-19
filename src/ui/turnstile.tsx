"use client";

import { useEffect, useRef, useState } from "react";

// Cloudflare Turnstile in its quiet mode (ADR 0060): nothing shows unless Cloudflare wants proof. With no site key set there is no widget and no wait.
const KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type Api = { render: (el: HTMLElement, o: Record<string, unknown>) => string; remove: (id: string) => void };
let loading: Promise<Api> | null = null;

function load(): Promise<Api> {
  const w = window as unknown as { turnstile?: Api };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => (w.turnstile ? resolve(w.turnstile) : reject(new Error("turnstile")));
    s.onerror = () => {
      loading = null;
      reject(new Error("turnstile"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

function Widget({ onToken, className }: { onToken: (t: string) => void; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let id = "";
    let gone = false;
    load().then(
      (api) => {
        if (gone || !box.current) return;
        id = api.render(box.current, {
          sitekey: KEY,
          appearance: "interaction-only",
          callback: onToken,
          "expired-callback": () => onToken(""),
          "error-callback": () => setFailed(true),
          "timeout-callback": () => setFailed(true),
          "unsupported-callback": () => setFailed(true),
        });
      },
      () => setFailed(true),
    );
    return () => {
      gone = true;
      if (id) (window as unknown as { turnstile: Api }).turnstile.remove(id);
    };
  }, [onToken]);

  return (
    <>
      <div ref={box} className={className} />
      {failed && (
        <p role="alert" className="text-base text-bad">
          The security check didn&apos;t load. A school network or ad blocker can block it, so try another network, then reload.
        </p>
      )}
    </>
  );
}

// A form calls this, renders `widget` inside itself (`className` can cancel the parent's gap while the widget is empty), sends `token` with its submit and calls `reset()` after each use, since a token works once.
export function useTurnstile(className?: string) {
  const [token, setToken] = useState("");
  const [round, setRound] = useState(0);
  return {
    token,
    ready: !KEY || !!token,
    reset: () => {
      setToken("");
      setRound((n) => n + 1);
    },
    widget: KEY ? <Widget key={round} onToken={setToken} className={className} /> : null,
  };
}
