# 0037 Front page features as a Linear-style grid of built vignettes

Status: accepted, 2026-12-18. Amends the front page of 0034 (header, hero layout and sign-in page stand) and the screenshot sections of 0031.

## Decision

The front page's middle is one section laid out like linear.app's "Build on a shared foundation": a bold headline with a gray second line, a row of four labeled steps (Sign up, Check in, Review, Grade) joined by hairlines that jump to their cards, then a grid of six cards (sign-ups, check-in at the door, review, hours, grades, scheduling), each with a small illustration and a caption in the "**Bold.** gray continuation" pattern beside a round arrow to `/sign-in`. Texts, staff duties and student privacy follow as three one-line captions without art. The hero headline is "Throw the party. We'll keep the list.", the closing line is "See you at the party." with a Get started pill, and the home header's wordmark is 27px, 35% bigger than the 20px it was. The footer carries a "Why Gatsby?" button that opens a native popover explaining the name: Jay Gatsby threw every party for Daisy, and Daisy is ourdaisy.com, the Santa Teresa club hub. That note is the one place the page names a school, at the owner's request, as an exception to the no-customer-names rule of 0031.

The illustrations are built React and CSS in `src/features/home/vignettes.tsx`, not screenshots: fixed 300 by 196 stages with made-up people, looping 5 to 7 second keyframes that move only transform and opacity (the review stack also steps z-index, which changes stacking and never layout). Each element's resting style is its finished frame, so `prefers-reduced-motion` turns the loops off and shows a complete, readable still. The grades card shows Canvas's mark beside the word Canvas, because grades are sent to Canvas behind a confirmed batch (ADR 0019); the copy says "you send them to Canvas when you say so" and claims nothing more.

## Why

The owner found the alternating text-and-screenshot sections unread and asked for Linear's presentation, where a small moving picture carries the idea and a sentence finishes it. Built vignettes stay legible at card size, cost no image bytes, and cannot drift from a fixture the way rendered screenshots do. The loops are slower than the 120 to 200ms interface motion of DESIGN.md because they illustrate rather than respond, and they are confined to this page.
