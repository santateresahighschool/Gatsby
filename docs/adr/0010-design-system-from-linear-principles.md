# 0010 Design system built from Linear's principles, not its pixels

Status: accepted, 2026-12-17. Extends 0007.

## Context

The bar is "what if Linear's team built a sign-up app". Linear publishes its philosophy (the Linear Method, the 2024 redesign posts, the 2026 calmer-interface refresh) but no tokens; its own posts say they give no specific values for density, spacing or icon sizes.

## Decision

`DESIGN.md` is the contract. It copies Linear's principles (quiet chrome, structure felt rather than seen, few icons, fixed action positions, a theme computed in OKLCH from base, accent and contrast, keyboard parity for every action, optimistic writes with Undo) and sets Gatsby's own values for type, spacing, rows, radius and motion.

How it is built:

- Teacher views are projections of one model, `{layout, filters, groupBy, orderBy, columns}`, kept in the URL and saved to a `views` table. TanStack Table and TanStack Virtual drive the table, dnd-kit the board, a plain CSS grid the calendar, cmdk the palette and Base UI or Radix the context menus. openstatusHQ/data-table-filters is the reference for filter chips.
- Speed comes from TanStack Query optimistic mutations with rollback, Supabase Realtime patching the cache and prefetch on hover. A local-first sync engine is not needed at pilot scale.
- Students get an installable PWA that also works fully in a browser tab, because managed school Chromebooks often block installs.
- Sign-in is one Google button. Google One Tap on desktop, the redirect flow on phones with `prompt=select_account`, the school domain pre-filtered by `hd` and enforced on the server, and wrong-account copy that names the account used and offers "Use a different account".
- Check-in is the student's phone scanning the kiosk code, never a webcam reading the phone, with webcam scanning and name search kept as fallbacks.

Review skills: Vercel's web interface guidelines, Emil Kowalski's design-engineering skills for motion and the local `avoid-ai-design` audit run on every screen.
