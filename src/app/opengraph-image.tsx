import { ImageResponse } from "next/og";
import { MARK_BOTTOM, MARK_TOP } from "@/ui/wordmark";

export const alt = "Gatsby";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BG = "#fefdfc"; // token-ok: an image renderer cannot read CSS variables
const INK = "#1f1e22"; // token-ok: same
const INK_2 = "#5c5a60"; // token-ok: same

// The share card for every public page: the mark over the product line, on the page background.
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 96px", background: BG, color: INK }}>
        <svg width="157" height="157" viewBox="0 0 100 100" fill={INK}>
          <path d={MARK_TOP} />
          <path d={MARK_BOTTOM} />
        </svg>
        <div style={{ marginTop: 40, fontSize: 84, fontWeight: 700, letterSpacing: -2 }}>Gatsby</div>
        <div style={{ marginTop: 12, fontSize: 40, color: INK_2 }}>Sign-ups, QR check-in and volunteer hours for your student body.</div>
      </div>
    ),
    size,
  );
}
