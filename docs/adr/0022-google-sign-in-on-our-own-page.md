# 0022 Google sign-in happens on our own page, so Google shows our domain

Status: accepted, 2026-12-18. Refines 0003 (the provider and roles stay), and the email sign-in and front page decisions are appended to this record by their own PR.

## Decision

The Google button on the front page is Google Identity Services, rendered on our page. When the person picks an account, Google hands the browser an ID token, a server action passes it to `supabase.auth.signInWithIdToken({ provider: "google", token, nonce })`, and the same roster claim and role routing as before run right after. The redirect through Supabase's hosted OAuth endpoint stays only as the fallback, shown when Google's script fails to load within three seconds, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is missing, or the page origin is not in the allowlist. Every attempt gets a fresh nonce, and any error in the callback or server action sends the person to `/not-on-roster?why=error`.

The nonce is made in the browser for each attempt: a random raw value goes to Supabase and its SHA-256 hex goes to Google, which embeds it in the token. Supabase hashes the raw value it receives and compares, so a stolen token cannot be replayed. "Skip nonce check" stays off in the Supabase Google provider.

The client ID is public and ships as `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in Vercel production and preview. Supabase already trusts it, because it is the client ID configured on the Google provider.

## Why

Through the redirect flow Google's chooser says "to continue to vdzrnesykpzyrtexpmyr.supabase.co", which looks like phishing to a student and to Mr. Pham. A custom Supabase auth domain fixes that for a monthly fee. Rendering the button ourselves makes Google show the page origin, `ourgatsby.com`, for free, and it saves a full-page round trip.

## Consequences

- The OAuth client in Google Cloud needs `https://ourgatsby.com` and `https://www.ourgatsby.com` (and `http://localhost:3000` for development) as Authorized JavaScript origins, and the app name and logo set in Google Auth Platform branding. The button renders only when `location.origin` is in `NEXT_PUBLIC_GIS_ORIGINS` (default: those three origins), so previews on `*.vercel.app` and any origin not yet added in Google Cloud get the redirect button instead of a Google error.
- The authorized redirect URI of the client stays as it is, because the fallback still uses it.
- Google's button is 40px tall and a fixed shape, so it sits centered in the 52px slot where our own button used to be.

Amended 2026-12-18: with `NEXT_PUBLIC_GIS_ORIGINS` unset, the allowlist is the root domain (`NEXT_PUBLIC_ROOT_DOMAIN`), its `www`, and localhost, because Google has no wildcard origins and a school subdomain such as `sths.ourgatsby.com` answered 403 after the Google-branded button had already been drawn. School subdomains go straight to the redirect button. The button also redraws at its new width when its container resizes.
