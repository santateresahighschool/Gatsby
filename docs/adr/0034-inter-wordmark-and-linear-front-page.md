# 0034 Inter semibold wordmark, and a front page laid out like Linear's with sign-in on its own page

Status: accepted, 2026-12-18. Supersedes the Futura Bold wordmark in 0031 and the sign-in stack on the front page described in 0031 and 0027. The rest of 0031 (generic page, screenshots, Antiwhisper as operator, favicon set) stands, and the Google Identity Services button of 0022 is unchanged.

## Decision

The wordmark is the mark beside "Gatsby" set in Inter semibold at -0.025em tracking with Inter's default double-storey "a", the plain grotesk look the owner picked over Futura. Futura, Jost and the `--font-brand` token are gone, so the whole product is one family. The mark is 0.8em tall, a touch taller than Inter's 0.727em capitals so the solid shape does not read smaller than the letters, and it is centered on the cap height rather than the line box: the word's box is trimmed to cap height and baseline with `text-box: trim-both cap alphabetic` and the mark sits 0.02em higher to cancel the browser's rounding of font metrics. Measured with Playwright at 4x, the mark's ink center and the "G" ink center differ by at most 0.1 CSS px at 20 and 26px. In the console sidebar the mark sits in the 15px icon column beside the workspace name, so the name starts on the same x as every nav item's text.

The front page `/` copies linear.app's structure in Gatsby's light theme: a 64px header with a hairline under it, the wordmark at left and a "Log in" link plus a 32px "Get started" pill at right; then a two-line headline at 60px in Inter medium, the one sanctioned sentence, two 40px pills ("Get started" filled ink, "Talk to us" a quiet grey mailto to the operator), and the framed console screenshot, with the logo, headline, buttons and frame sharing one left edge. Sign-in moves to `/sign-in`, a centered page holding the same email-code and Google form. Signed-out redirects now land on `/sign-in?next=...`, and old links to `/?step=code`, `/?email=` or `/?next=` redirect there with their parameters.

## Why

The owner preferred the neutral grotesk wordmark and asked for the front page to read like Linear's, down to the alignment of the logo and the buttons. A full-width sign-in stack in the hero is what made the old page read as a login screen rather than a product page, and Linear's pattern of two compact buttons with sign-in a click away fixes that without losing a step for anyone, since every protected page still sends a signed-out visitor straight to the form.
