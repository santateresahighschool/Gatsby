# 0061 Security baseline: closed grants, a server-only sign-in precheck, a per-domain school cap and browser headers

Status: accepted, 2026-12-18.

## Decision

Every table in `public` keeps row level security on, and an audit of the final schema found no policy that lets one school reach another's rows. The holes were in function grants. The `alter default privileges in schema public` revoke in `20261218100400_rls_grants_cron` cannot remove PUBLIC's global EXECUTE default, so functions created after it without their own revoke were callable by anon. Migration `20270109120000_security_baseline` revokes the access writers (`grant_access`, `revoke_access`, `restore_access`, `set_admin`) from anon, makes `log_expired_access` cron and service role only, and names the pure policy helpers' grants explicitly. The global default stays, because test helpers and invoker-side helpers rely on it; instead `supabase/tests/security_baseline.sql` fails CI whenever a callable SECURITY DEFINER function in `public` is left open to PUBLIC.

`sign_in_check` trusted a caller-supplied address hash, so anyone calling PostgREST directly could skip the per-address cap. It is now service role only, and the sign-in action calls it with the service client and the hash of the address the server saw.

Rate limits stay in Postgres with no paid service. Sign-in has `sign_in_check` (200 checks an hour per address, 5 codes an hour per email) behind Supabase Auth's own email and OTP limits, which are set in the hosted dashboard since there is no `config.toml`. The kiosk scan already limits per address and per device cookie in `scan_ticket`. `create_school` keeps three schools per login and gains ten new schools per staff domain per day, raised as `domain_busy` by a trigger on `schools`, so one owned domain cannot mint logins to fill the slug space.

`next.config.ts` sends a Content Security Policy (`default-src 'self'`, Supabase for fetch and realtime, Google Identity Services for the sign-in button and Cloudflare Turnstile (ADR 0060) for the challenge as the only outside origins, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action` limited to the app, Supabase and Google sign-in), HSTS for two years on every subdomain without preload, `nosniff`, `X-Frame-Options: DENY`, `strict-origin-when-cross-origin`, a Permissions-Policy that allows only the camera (Paper In) and `Cross-Origin-Opener-Policy: same-origin-allow-popups`, which the Google sign-in popup needs. Scripts keep `'unsafe-inline'`, because Next inlines its bootstrap and a nonce would force every page dynamic.

## Why

Postgres is the only judge of what is true (ADR 0033), so the fixes are grants and a trigger rather than checks in TypeScript, and the sweep test keeps the next migration honest without anyone remembering. The headers cost one config block and remove clickjacking, plugin and third-party script exfiltration paths.

## Consequences

The migration and the code change work in either order, and a precheck that cannot run is skipped rather than blocking sign-in. A new outside origin in the browser (an analytics script, an embedded video) needs a line in the CSP first. A district opening more than ten schools in a day writes to us. Moving behind a proxy that rewrites `x-forwarded-for` needs the sign-in hash to read the proxy's client address header.
