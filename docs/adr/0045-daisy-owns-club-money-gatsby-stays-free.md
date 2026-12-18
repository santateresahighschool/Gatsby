# 0045 Daisy owns club money and RPOs, Gatsby does not own the ledger, and Gatsby stays free for now

Status: accepted, 2026-12-18. Partially supersedes 0040: its ranked item 1 (purchase requests and the student-body ledger) and the `money` capability it introduced are withdrawn, and the other four ranked pieces and everything else in 0040 stand. 0040 is kept as written.

## Decision

Gatsby does not take over school finances. It holds no account balances, no purchase-request table and no spending ledger, and it does not ask an advisor to move money approval out of the district's own process. Many districts run money on paper, PDFs and their own systems (at Santa Teresa that is ASBworks bank reports and signed RPO forms), and a product that insists on replacing that loses those schools and puts us in the audit path for a fund we cannot make correct. The hours ledger of rule 3 is unaffected, and so is the `money` capability being absent: grants stay at plan, review, door, message, people and grades.

Daisy (ourdaisy.com, repo imjoshuahwang/daisy) is the club-facing hub and owns the money side: RPOs (purchase requests), the club transfer, fundraiser and activation forms, and per-club accounts, meaning which club has which balance, which RPOs it filed and what each decided. Daisy keeps PDF output as a first-class path, so a district that prefers paper prints the same RPO it would have signed by hand and nothing downstream depends on the digital copy.

Gatsby stays free for now: no price, no paywall and no billing work is planned, which puts the earlier plan of one flat yearly price per school after the 2027 beta on hold until the owner reopens it.

Paper In keeps one photo per tap: the live camera takes a single frame each time the admin taps, and a tap never starts a burst or a video (the owner confirmed this).

## What Daisy has today

Read on 2026-12-18 at commit 90d39f1. Daisy is a Next.js 16 app with its own Supabase project (separate from Gatsby's, with one `signatures` table behind Supabase email and password sign-in) and its own domain. The RPO builder is a wizard that ends in a pdf-lib PDF plus meeting minutes, with share links that carry state in the URL hash and an opt-in signing link. Saved RPOs and meetings live in the browser's localStorage behind an `RpoStore` seam written to be swapped for Supabase tables, so there are no server-side RPOs or per-club accounts yet. Club accounts are a read-only view of balances and encumbered amounts parsed from the biweekly ASB bank PDF into `data/accounts.json`, with available balance and a pending-RPO count computed on top. Clubs, charters, officers and advisor emails come from the ASB activation tracker sheet.

## Integration shape

Daisy needs real per-club accounts before any link is worth building: a club, its officers and advisor, its RPOs and statuses, and its balance snapshots, in Daisy's Supabase. That is Daisy's own epic and is the precondition of the second and third options below. Scored on value to an advisor per dollar of build (1 to 5) and the owner minutes a day it adds to run (lower is better):

1. Shared sign-in plus deep links. Gatsby's console links an officer or advisor to their club's page on Daisy and Daisy links back to Gatsby's three student things, with each side accepting the other's school Google identity. Value 3, build about one builder day, owner minutes 0. Chosen first because it needs no shared data.
2. Gatsby reads Daisy's club account totals. A read-only, per-school signed feed from Daisy (balance, encumbered, open RPO count per club) shown on the advisor's Gatsby home and next to each club. Value 4, build two to three days, owner minutes 0 once the feed is signed. Second, after Daisy stores per-club accounts server-side.
3. Advisor approval of Daisy RPOs inside Gatsby. Daisy's submitted RPOs appear in Gatsby's triage queue and the advisor's decision is written back to the RPO. Value 5, build a week or more plus a write path in both apps, owner minutes small but real since it adds a second place to approve. Last, and only for schools that opt in; a school on paper keeps its box and Wednesday-lunch review and Gatsby shows nothing for it.

The recommendation is 1 now, 2 when Daisy has accounts, 3 only on demand. A cheaper fourth path, a Gatsby page that embeds Daisy's RPO builder in an iframe, is rejected because it breaks Daisy's PDF and share-link flow on phones and ties two release cycles together.

## Consequences

Purchase request and Account leave CONTEXT.md as Gatsby words and the northstar goal drops the ledger. PR 71 (Gatsby-native purchase requests) is on hold and not merged. What it holds that survives is small: the dollar parser and formatter in `src/features/purchases/money.ts` and its test, the append-only decided-row pattern and the migration's reopen-as-undo idea, which are reusable if option 3 ever needs a mirror table of Daisy decisions, though none of it ships before Daisy has server-side RPOs. The `money` grant, the purchases console page and the SQL tests are not worth carrying.

## Why

The advisor's money trail matters, but the club-facing side is where RPOs are made and where the paper process lives, and Daisy already speaks that process in the district's own forms. Letting Gatsby stay the student-body operations product and Daisy the club-money product keeps both small, lets a paper-first district adopt either alone, and makes the connection between them the expansion path rather than a rewrite of how a school handles its funds.
