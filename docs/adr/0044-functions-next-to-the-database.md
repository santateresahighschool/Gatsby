# 0044 Vercel functions run in sfo1, next to the Supabase database

Status: accepted (2026-12-18)

## Context

The Supabase project (`vdzrnesykpzyrtexpmyr`) lives in AWS us-west-1 (N. California): its database host resolves into 2600:1f1c::/36, which AWS publishes as us-west-1. The Vercel project's function region was the default `iad1` (Washington DC), so every server read crossed the continent, about 60 to 70 ms per round trip. A signed-in page makes two serial stages of reads (the roster row, then everything else in parallel), so the region alone cost 120 to 150 ms of every console and student load before any query ran, and every server action paid it twice more (action, then the revalidating render).

## Decision

`vercel.json` pins `regions` to `["sfo1"]`, Vercel's N. California region and the closest to us-west-1. If the database ever moves, this file moves with it in the same PR.

## Consequences

Every serial hop in a request gets about 60 ms cheaper, which makes the "fewer serial reads" work of ADR 0037 worth about twice as much. Visitors far from California pay a little more to reach the function but the page is already streamed from the edge, and the function was never near them. Hobby plans take one region, which is all this needs.
