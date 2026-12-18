# Gatsby design contract

Every screen is built from this file. If a token you need is missing, add it here in the same PR instead of inventing a one-off. Rationale lives in ADR 0010.

## Principles, taken from how Linear works

- The work wins. Shifts, hours and the signups table are loud; navigation, headers and chrome sit a few notches quieter.
- Structure is felt, not seen. Group with spacing and alignment. Hairlines are for tables and lists only, and nothing gets a box just to look organized.
- Few icons, small and unboxed. An icon has to help someone scan, such as a status dot, or it goes. Buttons are words.
- Actions live in the same place on every view, and anything you can click you can also reach from the command palette and, for the frequent ones, a single key.
- Every write is optimistic with Undo in a toast. There is no "are you sure" except for permanent delete.
- Violet means state (selected, checked in, focus, the primary action) and never decoration. If a screen has more than two violet things that are not state, remove some.

## Tokens

Color is computed in OKLCH from a warm-neutral base, one accent and a contrast level, so a high-contrast mode is the same theme with contrast turned up.

| Token | Value | Role |
|---|---|---|
| `--bg` | `oklch(0.995 0.002 85)` | page |
| `--panel` | `oklch(0.978 0.003 85)` | sidebar, peek panel, drawers |
| `--line` | `oklch(0.925 0.004 85)` | hairlines, about 7% from the surface |
| `--ink` | `oklch(0.22 0.01 285)` | primary text |
| `--ink-2` | `oklch(0.50 0.01 285)` | secondary text |
| `--ink-3` | `oklch(0.66 0.008 285)` | placeholders, disabled, shortcut hints |
| `--accent` | `oklch(0.50 0.13 290)` | muted violet, state only |
| `--accent-wash` | `oklch(0.965 0.02 290)` | selected rows, success fill |
| `--ok` | `oklch(0.58 0.12 155)` | checked out, credited |
| `--warn` | `oklch(0.70 0.13 75)` | waitlist, needs review |
| `--bad` | `oklch(0.56 0.17 25)` | removed, expired |

Type: Inter Display for page titles (22px, weight 600, letter-spacing -0.015em) and Inter for everything else, with tabular numbers wherever hours, counts or ranks appear. Desktop body is 13px on 20px with 500 for emphasis and 12px for secondary. Phone body is 16px, which also stops iOS from zooming into inputs, with 28px titles.

Spacing is a 4px grid using 4, 8, 12, 16, 24, 32 and 48. Desktop rows are 36px in lists, 32px in dense tables and 28px in the sidebar, and phone touch targets are at least 44px. Radius is 6px on controls, 8px on menus and 12px on drawers and dialogs. Icons are Lucide at 15px on desktop and 20px on phones with a 1.5px stroke.

Motion runs 120 to 200ms on `cubic-bezier(0.23, 1, 0.32, 1)`, animating only transform and opacity. Keyboard-triggered actions such as the palette and J or K never animate. Everything respects `prefers-reduced-motion`. A spinner appears only after 200ms and then stays at least 400ms.

Focus is a 2px accent ring offset by 2px, on `:focus-visible` only.

## Layout

- Teacher desktop: a 224px quiet sidebar, a 44px header holding the view title, filter chips and the display-options button in fixed positions, the view itself, and a 400px peek panel that opens as an in-flow column on the right, so the list narrows beside it and scrolls sideways instead of clipping.
- Student phone: a bottom tab bar with Shifts, Hours and Leaderboard padded by `env(safe-area-inset-bottom)`, primary actions in a sticky footer in the thumb zone, and details in bottom drawers rather than modals.
- Kiosk: full screen, with the shift name and a live checked-in counter at the top and the rotating code taking about 60% of the height. Exiting needs a long press and the teacher PIN.

## Keyboard (teacher)

`⌘K` palette, `C` create shift, `F` filter, `/` search, `J` and `K` move, `X` select, `Shift`-click to select a range, `Space` peek, `Enter` open, `A` mark attended, `Esc` back one layer, `?` shortcut sheet. Tooltips show the key.

## Copy

Empty states are one line plus the action and its key ("No shifts yet. Press C."). Errors name the problem and the fix ("This code expired. Scan the screen again."). Never "Access denied", never an illustration, never helper paragraphs.

## Review gate

Before a screen merges it passes the Vercel web interface guidelines and an `avoid-ai-design` audit in detect mode. Inter and the violet accent are deliberate choices from the brief, so they are marked as ignored for that scanner.
