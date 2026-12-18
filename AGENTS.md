# Gatsby agents guide

## Read order

1. `northstar.md` for why and the hard rules.
2. `CONTEXT.md` for the words (shift, not slot; signup, not RSVP).
3. `docs/adr/README.md`, then only the ADRs that touch your task.

## Map

The repo is docs-first while the product is being defined. Code arrives in the order set by ADR 0001, and the map grows with it:

- `docs/adr/`: decisions, numbered, superseded and never edited away.
- `scripts/check-adr-index.mjs`: fails when an ADR file is missing from the index.

## Workflow

- One branch and one PR per piece of work, squash-merged, and main stays green.
- A decision that changes how the product works gets an ADR in the same PR.
- Port from the old `sthsasb-com` codebase by idea, not by copying files: read the old code, then rewrite it against this repo's words and schema (ADR 0001).
- Never commit staff names, emails, invite codes or student data. This repo is public.
