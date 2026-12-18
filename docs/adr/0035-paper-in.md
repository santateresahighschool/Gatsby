# 0035 Paper In: an admin photographs a paper sign-in sheet and confirms the hours a model read off it

Status: accepted, 2026-12-18.

## Decision

Paper In lives at `/teacher/paper` and only admins reach it, because the teacher layout already requires an admin and every Paper In function in Postgres checks `is_admin()` again on its own. The admin picks a shift that has already started, takes or uploads a photo of the sheet, and the browser shrinks it to a 1600px JPEG and hands it once to a server action, which sends it to OpenRouter with `data_collection: deny` and keeps it nowhere else, so the photo is never written to storage, the database or a log and lives only in the browser's memory as an object URL until the page moves on.

A scan is spent in Postgres before the photo leaves the server, and each school gets 30 scans per school-local calendar month, counted in `paper_scans` behind a per-school advisory lock so two admins cannot both take the thirtieth, while a read that comes back empty or fails gives its scan back. That table holds who scanned, when, for which shift, which model answered and which batch credited the sheet, and it never holds a name, a time or anything the model read.

What the model read becomes draft rows that the admin checks one by one, with each written name matched to the roster as Matched, Check or Pick, and nothing is credited until the admin presses Credit. Confirming writes manual ledger rows, approved by that admin, as one `add_hours` batch whose id is the write's request id, so the existing Undo toast and `undo_batch` void the whole sheet at once, and a student the kiosk already credited for that shift is skipped rather than paid twice.

The model is `google/gemma-4-26b-a4b-it` with `mistralai/mistral-5-nano` as the fallback, both at temperature 0. They were benchmarked through OpenRouter at temperature 0 with data collection denied on a synthetic 12-row sheet in a handwriting font plus a blurred, rotated, low-contrast JPEG q35 copy of it. Gemma 4 26B read 12 of 12 names and 24 of 24 times on both, at $0.00006 to $0.00009 a sheet in 0.8 to 1.9 seconds. Mistral 5 Nano also read 12 of 12 and 24 of 24, at $0.00019 in 2.3 seconds. Gemini 2.5 Flash Lite read every name but only 21 of 24 times on the clean sheet, at $0.00011 to $0.00014 in 1.4 seconds, and Qwen 3.7 Flash was perfect but cost $0.0003 to $0.0004 and took 13 to 18 seconds.

## Why

Schools still pass around paper when the kiosk is down or a shift happens off campus, and typing those sheets in by hand is the chore that makes hours late. Gemma was the cheapest and fastest model at perfect accuracy, so a school's full 30 scans cost under a cent a month, and the cap exists to bound abuse and cost rather than to ration a normal month. Keeping the photo out of storage and names out of `paper_scans` means a sheet of minors' handwriting never becomes a record Gatsby has to protect.
