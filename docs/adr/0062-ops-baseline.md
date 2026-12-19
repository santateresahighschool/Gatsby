# 0062 Ops baseline: a health route, mailed errors, an uptime check, mail records and a cron checklist

Status: accepted, 2026-12-18. The wave brief reserved 0061 for ops and the task named 0062, so this is 0062.

## Decision

`GET /api/health` asks Postgres one cheap question through the public `school_slug_status` RPC, with no session, and answers `{"ok":true}` with 200 or `{"ok":false}` with 503, never cached and never saying why. It is open in `proxy.ts` like every `/api/` route.

There is no error-monitoring account. Vercel's logs already hold every uncaught server error, and `src/instrumentation.ts` adds an `onRequestError` hook that, only when `OPS_ALERT_EMAIL` is set, mails the operator through Resend's HTTP API (`src/lib/ops-alert.ts`, using `RESEND_API_KEY`, sending from `OPS_ALERT_FROM` or `alerts@<NEXT_PUBLIC_ROOT_DOMAIN>`). A memory-only guard lets one mail through per error kind per hour (kind is route, error name and the start of the message), folds the number it held back into the next mail as a digest line, and caps the whole instance at 20 mails an hour. Each serverless instance keeps its own guard, so a busy deploy may mail a handful of times an hour and never thousands. The mail carries the method, the route pattern (never the real path, which can hold an invite code), the message with email addresses masked and a short stack, and never headers or cookies. A mail that Resend refuses frees its slot, so the next occurrence tries again.

`scripts/uptime-check.mjs` requests `/`, `/sign-in`, `/api/health` and `/c/000000` (a redirect counts as up) and exits 1 when any fails or takes over ten seconds. It mails through the same function when the site goes down, hourly while it stays down and once on recovery, remembering that in `/tmp/gatsby-uptime.json`. `ops/com.gatsby.uptime.plist` is a template that runs it every five minutes under launchd on the mini; it is not installed, and its four REPLACE values are the deploy checkout, the root domain, the operator address and the Resend key.

## Mail records found on 2026-12-18

Resend reports `ourgatsby.com` verified for sending (receiving off), and the records agree.

- `resend._domainkey.ourgatsby.com` TXT holds the DKIM key. Present.
- `send.ourgatsby.com` is a CNAME to `send.forge.rmta.net`, which supplies the MX (`10 feedback.forge.rmta.net`) and the SPF (`v=spf1 include:_spf.forge.rmta.net ~all`). Present, and the bounce address is on this subdomain, so SPF aligns for it.
- `_dmarc.ourgatsby.com` TXT is `v=DMARC1; p=none;`. Present but monitoring-only, and without a report address it monitors nothing.
- The apex holds A `76.76.21.21`, `www` CNAME `cname.vercel-dns.com`, `sths` CNAME `47c8145cabc59ce8.vercel-dns-017.com`, a Google site-verification TXT and a `work-accounts-domain-verification` TXT. No MX, no SPF and no CAA at the apex.
- No wildcard: `anything-else.ourgatsby.com` does not resolve, so every new school's address fails until a record exists (ADR 0055).

Missing, in order of value:

1. Wildcard for school addresses: `*` CNAME to the target Vercel shows for the project (`cname.vercel-dns.com` or the `vercel-dns-017` name `sths` uses). Explicit records such as `send`, `_dmarc` and `sths` keep winning over it. Vercel issues the wildcard certificate only when it serves the domain's nameservers or an `_acme-challenge` delegation, which ADR 0060 owns.
2. DMARC enforcement: replace the `_dmarc` TXT with `v=DMARC1; p=quarantine; adkim=r; aspf=r`. Resend signs with the domain's own key, so DKIM aligns and sign-in codes keep arriving. A `rua=` report address works only at a mailbox the apex can receive (it has no MX), so reports need a DMARC report service or a mailbox added first.
3. Optional hygiene: apex TXT `v=spf1 -all` (nothing sends from the bare apex) and a CAA record `0 issue "letsencrypt.org"` for Vercel's certificates. Neither affects delivery today.

Replies to `alerts@` and to sign-in mail have nowhere to land, since the apex has no MX; set `OPS_ALERT_FROM` to a mailbox that exists or add a forwarder before telling anyone to reply.

## Cron jobs defined in migrations

Ten jobs. Jobs marked Vault call a Next.js route through `pg_net` with `x-cron-secret`, and do nothing (returning null, still shown as succeeded) until Vault holds `cron_secret` plus the job's URL.

- `close-stale-sessions`, every 5 minutes: closes check-ins nobody checked out of, flagged for triage.
- `enqueue-reminders`, every 5 minutes: queues shift reminder texts. Scheduled twice by older migrations and collapsed to one by 20270103100000.
- `enqueue-checkout-asks`, every 5 minutes: queues the one check-out question ten minutes after a shift ends.
- `send-texts`, every minute (Vault `texts_url`): posts to `/api/texts/send`, which sends the queued texts through Textbelt.
- `send-reminders`, hourly at :00 (Vault `reminders_url`): posts to `/api/reminders/send` for the 24 hour and 2 hour push reminders.
- `canvas-resync`, hourly at :10: freezes terms that ended and re-pushes changed or failed Canvas assignments.
- `sweep-kiosk`, hourly at :17: deletes scan tickets, scan attempts and kiosk pairings older than a day.
- `log-expired-access`, daily 10:15 UTC: writes the access-log line for each expired access grant.
- `sweep-retention`, daily 10:37 UTC: removes data past its retention window (ADR 0050).
- `import-lock`, once at 08:00 UTC on 5 January: locks applied SUG imports, then unschedules itself, so its absence after that date is correct.

To check that they ran, in the Supabase SQL editor:

```sql
-- Every job with the outcome of its latest run.
select j.jobname, j.schedule, j.active, d.status, d.start_time, left(d.return_message, 80) as message
  from cron.job j
  left join lateral (select * from cron.job_run_details x where x.jobid = j.jobid order by x.start_time desc limit 1) d on true
 order by j.jobname;

-- Failures in the last day.
select j.jobname, d.start_time, d.return_message
  from cron.job_run_details d join cron.job j using (jobid)
 where d.status <> 'succeeded' and d.start_time > now() - interval '1 day'
 order by d.start_time desc;

-- For send-texts and send-reminders, whether the HTTP call itself landed (kept about six hours).
select id, status_code, error_msg, created from net._http_response order by created desc limit 20;
```

A job whose latest `start_time` is older than twice its schedule is not running. For the two Vault jobs a green `job_run_details` row proves only that the nudge was sent, so `net._http_response` is the real check, and a run of nulls there with nothing in `net.http_request_queue` means a Vault secret is missing.

## Consequences

Setting `OPS_ALERT_EMAIL` and `RESEND_API_KEY` on Vercel turns on error mail; without them the hook does nothing and logs stay the record. A sign-in outage that Supabase or Resend causes is invisible to `onRequestError` and is covered only by the uptime check reaching `/sign-in`, which does not send a code. Adding Sentry later replaces `alertOperator` and nothing else.

Go-live, 2026-12-18: `OPS_ALERT_EMAIL` is set in Vercel Production and `com.gatsby.uptime` is installed under launchd on the operator Mac. The wildcard record and DMARC `p=quarantine` from the missing list are done, with DNS now on Vercel, which settles what item 1 left to ADR 0060 (ADR 0063).
