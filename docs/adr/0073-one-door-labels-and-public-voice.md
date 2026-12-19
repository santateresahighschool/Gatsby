# 0073 One door may say "Get started", Gatsby speaks for itself in public, and the articles are Guides

Status: accepted, 2026-12-18. Amends 0072 (button labels) and 0053 (the "Articles" label), and supersedes the logo wall of 0038.

## Decision

Public buttons may say "Get started" as well as "Sign in", as long as every one of them goes to /sign-in, because the door is the destination and not the word on it. The front page's logo wall is six muted marks, replacing the sixteen-mark wall that 0038 described; the rest of 0038 stands where the page still follows it.

Antiwhisper appears on public pages only as the "A product of Antiwhisper" footer link, plus one sentence on each legal page (privacy, terms, student data and its agreement) naming it as the operator, since COPPA and California privacy law expect a policy to name the business behind the service. Everywhere else the pages say Gatsby or we, the guides' publisher in their structured data is Gatsby, and every public contact address is hello@ourgatsby.com, which already receives mail and is the address in `SUPPORT_EMAIL`.

The articles at /guides are labeled Guides, matching the top-nav link that already said so; the route and slugs do not change.

The join form tells a wrong-domain refusal apart by its `domain_not_allowed` code, which the join action now returns beside the words, instead of matching the start of the sentence.

## Why

The owner wants one brand in front of students and teachers, with Antiwhisper as the maker's credit only, and the earlier ADRs still described labels, logos and an address the site no longer uses.
