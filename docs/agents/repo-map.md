# Repo map

Where things live, so an agent searches with `rg` instead of listing directories. Regenerate the file lists with `git ls-files <dir>` when this drifts; the layout prose is moved from AGENTS.md.

## Layout

`DESIGN.md` is the visual contract and the reviewer's checklist: read it before touching any screen. Code is a Next.js app on npm.

- `src/app/`: routes only, thin. `(student)` holds the phone screens, plus `kiosk`, `teacher` and `check-in`.
- `src/features/<domain>/`: the real work, one folder per domain (shifts, signups, review, calendar, students, kiosk and so on), each with its views, a thin `actions.ts` and pure rules.
- `src/ui/`: restyled primitives (button, dialog, drawer, switch, toast) with no domain knowledge. Screens compose these instead of raw markup.
- `src/db/`: the single data door to Supabase, server-only; nothing else reads or writes data.
- `src/lib/`: pure helpers and the client engines (time, the write path, the entity cache).
- `docs/adr/`: decisions, numbered, superseded and never edited away.
- `scripts/`: repo checks and the screenshot rig.

## Routes (`src/app`)

Each route folder holds a thin `page.tsx` (and `loading.tsx`) that renders one feature view.

- Public: `page.tsx` (front page), pricing, guides, guides/[slug], docs/[[...slug]], schools, start, sign-in, privacy, terms, student-data, student-data/agreement, school-not-found, not-on-roster, join/[token], c/[code] (api).
- Student phone, `(student)`: shifts, hours, leaderboard. Staff phone, `(staff)`: duties, duties/open, duties/hours, duties/s/[id].
- Teacher console, `teacher`: calendar, review, signups, students, students/[id], students/import, paper, settings.
- Door: kiosk, kiosk/[shiftId], kiosk/[shiftId]/live (api), check-in, check-in/ticket (api).
- API: auth/callback, api/health, api/reminders/{send,subscribe,ics/[signupId]}, api/texts/{send,reply}. Dev-only previews: dev/console, dev/kiosk, dev/student.

## Features (`src/features/<domain>`)

- `auth`: actions.ts challenge.ts claim.ts code-form.tsx email-form.tsx email.test.ts email.ts google-button.tsx google-error.test.ts google-error.ts google-redirect.tsx host.ts id-token.ts nonce.test.ts nonce.ts school-picker.tsx schools.ts session.ts sign-in-form.tsx sign-in-page.tsx sign-in-portal.tsx untyped-rpc.ts use-busy.ts 
- `calendar`: actions.ts agenda.tsx calendar-view.tsx create-shift.tsx edit-shift.tsx layout.ts 
- `canvas`: actions.ts api.ts check.test.ts check.ts links.test.ts links.ts roster.test.ts roster.ts seal.ts 
- `docs`: content-running.ts content-setup.ts docs-nav.tsx docs-view.tsx docs.test.ts docs.ts home-screen-art.tsx platform-tabs.tsx platform.ts types.ts 
- `guides`: articles/checkin.ts articles/hours.ts articles/signups.ts guide-page.tsx guides.test.ts guides.ts toc.tsx types.ts 
- `home`: console-demo-nav.tsx console-demo-screens.tsx console-demo.tsx console-fixture.ts console-stage.module.css console-stage.tsx features.ts hero-words.module.css home.tsx imessage-phone.tsx imessage.module.css lock-mark.module.css lock-mark.tsx mega-footer.tsx partners.tsx pricing.tsx safety.tsx site-chrome.tsx vignette-parts.tsx vignettes-more.tsx vignettes.module.css vignettes.tsx 
- `join`: actions.ts errors.ts invite-link.test.ts invite-link.ts invite-section.tsx join-form.tsx who-are-you.tsx 
- `kiosk`: actions.ts clock.test.ts clock.ts kiosk-menu.tsx kiosk-name.tsx kiosk-picker.tsx kiosk-pin-setup.tsx kiosk-view.tsx pick.test.ts pick.ts state.ts ticket.ts use-kiosk-live.ts 
- `legal`: legal-page.tsx 
- `onboarding`: canvas-connected.tsx canvas-panel.tsx canvas-row.tsx replay-tour.tsx tour-steps.test.ts tour-steps.ts tour.tsx 
- `palette`: palette-body.tsx palette.tsx 
- `paper`: actions.ts camera-rules.test.ts camera-rules.ts camera.tsx match.test.ts match.ts paper-view.tsx 
- `reminders`: calendar-button.tsx due.test.ts due.ts ics.test.ts ics.ts remind-toggle.tsx 
- `review`: actions.ts confirm.tsx deck.tsx grid.tsx hours-sheet.tsx list.tsx review-card.tsx review-view.tsx stage.test.ts stage.ts 
- `schools`: actions.ts copy.ts start-form.tsx timezone-field.tsx 
- `settings`: actions.ts format.ts registry.test.ts registry.ts run-action.ts school-section.tsx settings-view.tsx use-flags.tsx 
- `signups`: actions.ts batch-dialog.tsx board.tsx peek.tsx signups-view.tsx status.ts table.tsx words.test.ts words.ts 
- `staff`: actions.ts alerts-strip.tsx duties-view.tsx duty-card.tsx open-view.tsx shift-sheet.tsx tab-bar.tsx use-save.ts 
- `student`: actions.ts check-in-done.tsx check-in-result.test.ts check-in-result.ts count-up.ts errors.test.ts errors.ts fmt.ts header.tsx hours-text.test.ts hours-text.ts hours-view.tsx install-hint.tsx leaderboard-view.tsx shell.tsx shift-detail.tsx shifts-view.tsx skeleton.tsx tab-bar.tsx viewer.tsx 
- `students`: actions.ts canvas-pull.tsx edit-hours.tsx grade-action.ts import-view.tsx label-columns.ts roster-mapper.tsx roster-parse.test.ts roster-parse.ts roster-review.tsx roster-sheet.ts staff-list.tsx student-detail.tsx students-view.tsx 
- `teacher`: group.tsx header.tsx live-cells.tsx live-toast.tsx nav-tree.ts nav.test.ts nav.ts pause-toggle.tsx popover.tsx property.tsx rail-focus.ts rail-panels.tsx right-rail.tsx school-identity.tsx setup-checklist.tsx shell-skeleton.tsx shell.tsx shortcuts.tsx sidebar.tsx store.tsx swipe-back.tsx sync-status.tsx tip.tsx today-view.tsx use-hotkeys.ts use-list-nav.ts use-query-state.ts use-writes.ts warm.tsx 
- `texts`: parse-time.test.ts parse-time.ts rules.test.ts rules.ts textbelt.test.ts textbelt.ts verify.test.ts verify.ts 

## Shared code

- `src/db`: canvas.ts duties.ts health.ts hours-requests.ts index.ts join.ts kiosk.ts people.ts review.ts roles.ts schedule.ts school-canvas.ts schools.ts settings.ts signups.ts student.ts types.ts 
- `src/lib`: cn.ts daisy-redirect.test.ts daisy-redirect.ts device.ts gate.ts keyboard-inset.ts lazy.tsx mod-key.test.ts ops-alert.test.ts ops-alert.ts school-address.test.ts school-address.ts school-clock.tsx supabase/admin.ts supabase/client.ts supabase/server.ts supabase/types.ts time.test.ts time.ts turnstile.test.ts turnstile.ts write.test.ts write.ts 
- `src/ui`: button.tsx dialog-impl.tsx dialog.tsx drawer.tsx feedback.tsx glyph.tsx grade-chip.tsx kbd.tsx mark-loader.tsx pill-bar.tsx rail.tsx sheet-impl.tsx skeleton.tsx splash.tsx switch.tsx tick.tsx toast.tsx turnstile.tsx wordmark.tsx 

## Database (`supabase`)

- `migrations/`: 59 timestamped SQL files, append-only; `rg -l <rpc_name> supabase/migrations` finds the latest definition.
- `tests/`: SQL tests run by `tests/run-sql.sh` on staging or CI: access.sql canvas_curve.sql concurrent_signup.sh create_school.sql cron_integrity.sql db_perf.sql groups.sql join_link_students.sql join_links.sql kiosk.sql kiosk_rerun_race.sql membership.sql offboarding.sql paper_in.sql per_school.sql pilot_rules.sql roster_import.sql roster_staff_hours.sql schedule.sql school_canvas.sql security_baseline.sql shift_roles.sql signup_race.sql staff_home.sql student_email_shape.sql student_grade.sql sug_import.sql tenancy.sql tenancy_keys.sql texts_textbelt.sql update_school_profile.sql 
- `seed.sql` is the fixture school; `staging.sh` brings gatsby-staging up to the checkout's migrations.

## Everything else

- `scripts/`: check-adr-index.mjs check-school-facts.mjs check-settings.mjs check-tokens.mjs e2e-shifts.mjs icons.mjs perf.mjs route-sizes.mjs screenshots.mjs seed-admins.mjs tokens-baseline.json uptime-check.mjs 
- `.github/`: `workflows/ci.yml` (check:adr, check:tokens, typecheck, lint, test, build, then SQL tests in a throwaway Postgres) and `pull_request_template.md` (the evidence block).
- `docs/`: `adr/` decisions, `agents/` the agent guides, `legal/`, `research/` (old teardowns, read only when asked). `prototype/index.html` is the first static mock, and `ops/` holds the uptime launchd plist.
- Root: `northstar.md`, `CONTEXT.md`, `DESIGN.md`, `AGENTS.md`, `next.config.ts`, `eslint.config.mjs`, `vercel.json`.
