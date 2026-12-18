# 0002 Stack: Next.js, Supabase, Vercel, one backend

Status: accepted, 2026-12-17

## Decision

Next.js (App Router) on Vercel, Postgres and Auth on Supabase, Tailwind with shadcn/ui as the component base. Tests run against a local Supabase in CI; there is no in-memory mock backend.

UI building blocks, all MIT: shadcn/ui, Origin UI (from the original repo or the MIT `apps/origin` folder only, since the rest of coss.com is AGPL), Tremor for charts, cmdk for the command palette, sonner for toasts and Vaul for phone drawers (pinned, as it is barely maintained). Cal.com is AGPL and is never copied; slot-picker patterns may be borrowed from the MIT Cal.diy fork after checking its license.

## Why

The old repo's biggest drag was the mock and Supabase backends living side by side. One backend with real database tests is less code and catches the bugs that matter, which live in Postgres.
