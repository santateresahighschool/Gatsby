# 0018 Design canon from three books

Status: accepted, 2026-12-18. Extends 0010.

## Context

Gatsby rolls out to students and staff together on 2027-01-05, and a wave of parallel builders is about to touch every surface at once: the student phone app, Mr. Pham's desktop console, the iPad kiosk and the texts. ADR 0010 gave them Linear's visual principles and Gatsby's tokens, which settle how a screen looks but not how a builder decides what belongs on it, what happens when someone gets it wrong, or whether a chart is worth drawing. Josh asked for the best designers' philosophies of UI, UX and design as a whole to be studied and put into the contract before builders start.

## Decision

`DESIGN.md` gains a Canon section distilled from three books, each chosen as the strongest single source for its layer and each translated into Gatsby rules with an example from a real surface, plus a reviewer checklist in the Review gate.

- UI: Refactoring UI by Adam Wathan and Steve Schoger (2018). Chosen over Butterick's Practical Typography and the Apple HIG because it is a book of decisions written for developers, which is who builds Gatsby, and its hierarchy and color chapters map directly onto the token system Gatsby already has.
- UX: Don't Make Me Think, Revisited by Steve Krug (3rd edition, 2014). Chosen over About Face because Gatsby's users are hurried scanners on phones between bells, which is exactly Krug's subject, and because its trunk test and "omit needless words" give reviewers checks they can run in a minute.
- Philosophy: The Design of Everyday Things by Don Norman (revised edition, 2013). Chosen over Dieter Rams's ten principles because Norman explains why people err and what design owes them, which is the right frame for a product where a forgotten checkout or a mistaken grade push lands on a teenager.

The Canon tightens three existing rules rather than adding new surfaces. Undo becomes a 6-second toast plus `⌘Z`, and sends that cannot be recalled (texts, Canvas pushes) wait in an outbox for the same window, so Norman's preference for undo over confirmation also covers actions that leave the building. Color never carries state alone, after Refactoring UI. The signed-out front page may hold one plain sentence about what Gatsby does, an exception to the no-helper-text rule that Krug's home-page chapter justifies. The old `A` for mark attended is withdrawn because the one-handed `WASD` review map, owned by ADR 0025, takes `D` for present and `A` for absent.

Where the Canon and the Linear-derived rules disagree, the Canon wins, because it is about people and the Linear rules are about pixels.

## Sources

Quotes in `DESIGN.md` were checked against the books' own tables of contents and published excerpts: refactoringui.com and its preview chapters for Refactoring UI, jnd.org's contents page for the revised Design of Everyday Things, and reader highlights of Don't Make Me Think for Krug's lines. Principles without quotation marks are paraphrases, not quotations.

## Consequences

Builders read the Canon with the rest of `DESIGN.md` before touching a screen, and reviewers run its checklist on every UI PR. A chart without an action, a status shown by color alone, or a write without Undo is now a review failure rather than a matter of taste.
