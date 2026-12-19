"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { renderSVG } from "uqr";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { useSchoolName } from "@/features/teacher/school-identity";
import { shortLink } from "./poster";

const btn = "max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px]";
const link = (token: string) => `${window.location.origin}/join/${token}`;

function Qr({ token, className }: { token: string; className: string }) {
  const svg = useMemo(() => renderSVG(link(token), { border: 0, ecc: "M" }), [token]);
  return <div role="img" aria-label="Student link QR" className={`${className} [&>svg]:size-full`} dangerouslySetInnerHTML={{ __html: svg }} />;
}

// The QR as big as the screen allows, for a projector or a phone held up to the back row.
function FullScreen({ token, onClose }: { token: string; onClose: () => void }) {
  const school = useSchoolName();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Student link, full screen" instant close top="0" className="!left-0 !h-dvh !w-screen !max-w-none !translate-x-0 !rounded-none !border-0 !bg-white !text-black">
      <div className="flex h-dvh w-screen flex-col items-center justify-center gap-[3dvh] px-6 py-[5dvh] text-center">
        {school && <span className="display text-[clamp(28px,6vw,64px)] leading-tight text-balance">{school}</span>}
        <Qr token={token} className="size-[min(86vw,62dvh)] text-black" />
        <span className="num text-[clamp(18px,3.4vw,40px)] break-all">{shortLink(link(token))}</span>
      </div>
    </Dialog>
  );
}

// Nothing shows on screen. The printer sees only this block (see .qr-poster in globals.css), and it leaves once the print dialog closes.
function Poster({ token, onDone }: { token: string; onDone: () => void }) {
  const school = useSchoolName();
  useEffect(() => {
    window.addEventListener("afterprint", onDone, { once: true });
    const t = setTimeout(() => window.print(), 50);
    return () => {
      clearTimeout(t);
      window.removeEventListener("afterprint", onDone);
    };
  }, [onDone]);
  return createPortal(
    <div className="qr-poster">
      {school && <div style={{ fontSize: "44pt", lineHeight: 1.1, fontWeight: 600 }}>{school}</div>}
      <div style={{ fontSize: "30pt" }}>Scan to join ASB</div>
      <Qr token={token} className="qr-poster-code" />
      <div style={{ fontSize: "20pt", wordBreak: "break-all" }}>{shortLink(link(token))}</div>
      <div style={{ fontSize: "16pt" }}>Open your phone camera and point it at the code.</div>
    </div>,
    document.body,
  );
}

export function PosterActions({ token }: { token: string }) {
  const [full, setFull] = useState(false);
  const [poster, setPoster] = useState(false);
  return (
    <>
      <div className="flex items-center gap-2">
        <Button onClick={() => setFull(true)} className={btn}>
          Full screen
        </Button>
        <Button onClick={() => (poster ? window.print() : setPoster(true))} className={btn}>
          Print poster
        </Button>
      </div>
      {full && <FullScreen token={token} onClose={() => setFull(false)} />}
      {poster && <Poster token={token} onDone={() => setPoster(false)} />}
    </>
  );
}
