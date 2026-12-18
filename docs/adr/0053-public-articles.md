# 0053 Public articles for schools, at /guides, labeled Articles

Status: accepted, 2026-12-18.

## Decision

Gatsby publishes 30 plain-language articles that answer the questions a teacher, advisor or counselor types into a search box, such as how to track volunteer hours, how to stop buddy check-ins or what to use instead of a sign-up sheet. The index lives at `/guides` and each article at `/guides/<slug>`; the route name is permanent because the slugs are indexed, while the label people read is "Articles". The index, the articles, `/sitemap.xml` and `/robots.txt` are public in `src/proxy.ts`, so a signed-out visitor and a search crawler read them like the front page.

The content is static TypeScript in `src/features/guides/articles/`, three files by topic (sign-ups, service hours, check-in), each article a typed `Guide` with an answer-first lede, numbered steps, a "Where Gatsby fits" section, an FAQ and related slugs. Pages follow the joinvenn.org guides layout (a back link, a large tight title, the lede, a byline by Joshua Hwang with read time, a sticky table of contents on wide screens) and render it with Article, BreadcrumbList and FAQPage JSON-LD, and the sitemap is built from the same list so a new article is listed by adding it. A node test holds the shape: unique slugs, complete fields, every related and inline link resolving, no Gatsby price stated, and the sitemap and proxy wiring.

An article never states a price for Gatsby: students are free forever, schools are free in the limited beta, and districts write to hello@antiwhisper.com. Statements about other products carry "at the time of writing" and point the reader to their current pages. The northstar rule that public pages never name a competitor is amended for these articles only: they name SignUp.com, SignUpGenius, MobileServe and Track It Forward because teachers search for "SignUpGenius alternative", and only the comparison steps do it, with facts that carry "at the time of writing". The front page and every other public page keep the rule (ADR 0031).

The top-nav link to Articles is added with the front page, not here.

## Why

Schools find tools by asking a search engine or an AI assistant a question, and an answer that sits on a page of its own, stated in its first paragraph, is what both quote. Static files keep the pages fast, free to host and reviewable in a PR like code, and a CMS would add a login and a database for content that changes a few times a year.
