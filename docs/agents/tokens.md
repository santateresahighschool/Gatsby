# Token rules for agents

Standing rules for every agent that works in this repo, decided in ADR 0080. Most of a run's cost is the context an agent carries and re-reads on every turn, so the cheapest agent is the one that takes few turns, keeps its context small, and never pulls bytes it will not use.

## Turns

- Take fewer, bigger turns. Batch independent commands into one shell call (`a && b; c`) instead of one call each, and never spend a turn on `cd`, `pwd`, `ls` of a path the repo map already names, or `cat` of a file you are about to edit.
- Cap a builder at about 40 turns. At the cap, stop and leave a five-line note (done, not done, the blocker, the files touched, the next step) for the lead instead of grinding on.
- Run `npm run verify` once for typecheck, lint, the node tests and both repo checks, instead of five separate calls; run `build` only when the task touches config, routes or server code.

## Reads

- Start from `docs/agents/repo-map.md` and `rg -n` for the symbol; do not list or open directories to learn the layout.
- Read file ranges (`sed -n '120,180p'` or the Read tool's offset and limit) once `rg -n` has given you the line, and read a whole file only when you are going to rewrite most of it.
- Read docs by section. DESIGN.md has an index at its top, and `sed -n '/^## Review gate/,/^## Taste log/p' DESIGN.md` pulls one section; AGENTS.md routes to `docs/agents/*.md`, read only when the task touches them.
- Keep command output short: `rg -l` before `rg -n`, `| head -40` on anything open-ended, `git diff --stat` before the full diff, `git log --oneline -n 10`. `rtk` is installed globally and compresses common command output; let it.
- `package-lock.json` and the tokens baseline are in `.rgignore`, so searches skip them; never open them by hand.

## Browser

- Check a screen with `agent-browser snapshot -i`, the interactive text tree, which costs a fraction of a screenshot and names every control you can click.
- Take screenshots only as PR evidence, at device scale 1, and never read them back into context; the reviewer opens them, the builder does not.

## Briefs and roles

- Every brief in a run starts with the same shared block, word for word, so the prompt cache hits across agents; the task-specific part comes after it, with the exact files and line ranges to read.
- Pick the model per stage: a small model for recon and log triage, a mid model for builders, the strongest only for the one judge or a hard decision.
- Size builders by work, one scoped task each, and group several small tasks under one reviewer rather than pairing every builder with its own.
- Reviewers read the diff (`git diff origin/main...HEAD`) and the evidence, not the files whole, and open a full file only to check a line the diff cannot show.
- A subagent returns a short conclusion, not file dumps or logs; long output goes to a file in `/tmp` and the report names the path.
