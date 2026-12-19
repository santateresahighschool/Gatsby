# 0069 Gatsby's phone app is the website saved to the Home Screen

Status: accepted (2026-12-18).

## Context

For now Gatsby ships no App Store app: a student opens their school's address in Safari and saves it to the Home Screen. On iOS 26 and later every saved site opens as a web app, so whatever the manifest and metadata say is what the student gets. A school lives on its own subdomain (ADR 0055) and the apex is marketing. The constraints found are in the research notes behind this PR (WebKit blog, WWDC23 "What's new in web apps", MDN compat data).

## Decision

- One manifest per address, from `src/app/manifest.ts` reading the request host. A school's subdomain installs as that school, with `short_name` its name when it fits under the icon (12 characters) and otherwise its address in capitals (`appLabel`), opening at `/` with `id` and `scope` set to `/` on that origin, so `/` sends each person to their own screen. The `id` moves from `/shifts` to `/`, so an existing Android install of the old manifest counts as a different app; iOS installs never re-read the manifest anyway. The apex installs as Gatsby. The school name is read by slug with the service client, name column only, cached a minute, because the manifest is fetched without a session and a school's name is already public once it has an address.
- The root layout sets no `apple-mobile-web-app-title`, since a static title would override the per-school name. Icons stay the existing opaque PNGs: iOS prefers `apple-touch-icon` (180) and ignores `maskable`; the 192, 512 and maskable 512 serve Android. Theme and background colors match the page background.
- A Home Screen app keeps its own cookies apart from Safari, so a student signs in once more inside it. The email code stays inside the app. Google sign-in is hidden in the installed app with a `display-mode: standalone` media query: on a school subdomain it is the full-page redirect, and an out-of-scope navigation can finish in a Safari sheet that does not share the app's cookies, so the round trip may land signed in in the wrong place. Revisit when a hand test on an iPhone shows the redirect coming back into the app.
- No offline service worker. A navigation handler would add a worker start to every page load on a product judged on speed, and nothing authed may be cached; iOS shows its own offline page. `public/sw.js` stays push-only.
- Signed-in people on the phone screens (students, and staff on the duty pages that share the student header) in iPhone Safari who have not installed see one closable line under the screen title pointing at Share, then Add to Home Screen, remembered per device. Other browsers, in-app browsers and the installed app never see it.
- Links out of scope (the apex's docs and legal pages, Canvas) stay plain links: iOS opens them in a sheet over the app with a Done button, which is the expected behavior, and `mailto:` opens Mail.
- Safe areas were already handled (viewport-fit cover, `env(safe-area-inset-*)` on the tab bar, headers, sheets and toasts, and the student shell scrolls inside `main`, so fixed bars never rubber-band). Push and badging are later work.
