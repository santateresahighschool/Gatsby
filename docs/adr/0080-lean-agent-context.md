# 0080 AGENTS.md is a short router, and token rules for agents are standing repo rules

Status: accepted, 2026-12-19.

## Context

A day of multi-agent builds showed that about 70% of the cost was context re-read on every turn. Builders ran 100 to 130 turns, made 871 tiny shell calls (`cat`, `sed`, `grep`, `cd`), read 105 screenshots into context and ignored agent-browser's text snapshots, and every agent read the 134-line AGENTS.md, DESIGN.md and a run playbook in full before starting.

## Decision

AGENTS.md is a router under 80 lines: read order, a map table, the hard rules as one-liners, and the Next.js block that `next dev` writes. The long material moved without edits into `docs/agents/` (architecture, code-taste, workflow, run-locally, deploy, build-order), read only when a task touches it, and "AGENTS.md rule N" in older ADRs and code now means rule N in `docs/agents/code-taste.md`.

`docs/agents/tokens.md` holds the standing token rules for any agent in this repo: fewer and bigger turns, batched commands, file ranges, `agent-browser snapshot -i` over screenshots, screenshots at scale 1 for PR evidence only and never read back, a cap of about 40 turns ending in a five-line note, briefs that open with an identical shared block, a model per stage, and reviewers who read diffs rather than files. `docs/agents/repo-map.md` replaces tree exploration, DESIGN.md opens with a section index, `npm run verify` runs every CI check but build in one quiet call, and `.rgignore` keeps the lockfile, the tokens baseline and `public/` out of searches.

## Consequences

An agent's fixed read drops from roughly 290 lines (AGENTS.md plus DESIGN.md) to under 60 plus the sections it needs. The cost is one more hop for long material, and the repo map drifts as files move, so it says how to regenerate its lists. Rejected: moving `docs/research` and `prototype` into an archive folder (nothing reads them by default, and moving them only churns links), and a `.claudeignore` file (Claude Code does not read one; `.rgignore` does the same job for search).
