# 0068 Public pages paint still and whole on the first frame

Status: accepted (2026-12-18). Amends 0051 (the console's scroll tilt and growth, and mounting it near the viewport).

## Context

Josh opened ourgatsby.com on his phone and called it slow and glitchy, pointing at the motion. Lighthouse mobile already read LCP 1.1s, TBT 0 and CLS 0, so the cost was what the eye saw rather than what the network did: the console frame painted empty and its preview popped in after the script loaded, the whole console tilted and scaled on every scroll frame, and the sticky header blurred everything that scrolled under it.

## Decision

- The console demo is rendered on the server from a fixed afternoon (`DEMO_NOW` in `console-demo.tsx`), so the server and the browser draw the same picture, the frame is full at first paint, and the browser only hydrates its clicks. The dev pages still pass the real clock.
- The console sits still at its finished size; the scroll-driven tilt and growth are gone.
- The public header is solid `bg-bg` with its hairline, with no backdrop blur.
- The logo wall ships no JavaScript: plain fixed-size images, and "See all partners" is a label for a hidden checkbox that the section reads with `:has`.
- Motion on public pages may never hide content at first paint or delay the largest paint. The hero's rotating word stays because its first word is on screen in the first frame, and the vignettes' 12-second loops stay because they illustrate, not reveal.

## Consequences

The demo's dates read as a fixed Thursday in January rather than today, which only wide screens show. Any new public motion is checked against the first-frame rule on a throttled 390 run.
