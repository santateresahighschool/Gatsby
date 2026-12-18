# Linear mobile, mapped to Gatsby's student phone app

Source: three iPhone screenshots of Linear's mobile app, taken December 18, 2026 at 6:50 and 6:51 AM, dark theme, all on an empty "My issues" screen. They show the tab bar, the page header with its tabs, the navigation sheet and the create menu, and nothing else: no populated list, no detail screen, no gesture, no keyboard, no transition. Anything below about swipes or haptics is Gatsby's own design, labeled as such, not something Linear was seen doing.

## What the screenshots show

1. **A floating bottom bar, not an edge-to-edge one.** Four icon-only tabs (Inbox, Reviews, My Issues, one more) sit in a single rounded capsule inset from the screen edges, with the active tab marked by a lighter pill behind its icon. A separate round "+" button floats to the right of the capsule at the same height, so creation is one thumb tap and is never a tab.
2. **A big title and pill tabs.** The page title ("My issues") is about 28px, bold, left-aligned, with one round overflow button ("...") at the far right. Under it, the sub-views (Assigned, Created, Subscribed) are plain text tabs, and the active one becomes a pill that also holds a filter icon, so filter is attached to the view it filters.
3. **A bottom sheet for navigation.** Tapping the workspace opens a rounded sheet from the bottom-left, a floating card over the dimmed page and not a full-height drawer, with a workspace switcher at the top, then rows with a left icon and a label (Inbox, Reviews, My Issues, Favorites, Drafts, Workspace, Teams, Settings, Search), the current one highlighted with a gray pill. Search lives here rather than in the header.
4. **A popover for create.** The "+" opens a small rounded menu above the button with one top item separated by a hairline and four creatable types below, each with an icon and a label.
5. **Empty state.** One muted outline illustration, one sentence ("No issues you are subscribed to"), nothing else, no button.

All surfaces are near-black with gray raised layers and white text, large rounded corners everywhere (capsule, sheet, buttons are fully round), text at about 17px, and icons about 24px with a light stroke. There is no color at all in these frames, which supports Gatsby's rule that color is state.

## Mapping to the student app

The student has three things (ADR 0006), so Gatsby's chrome is smaller than Linear's.

- **Tab bar.** Copy the floating capsule with an active pill, but with three tabs, Shifts, Hours and Leaderboard, each an icon plus a short label (Linear's icon-only bar works for power users, a student who sees it once needs the word), padded by `env(safe-area-inset-bottom)` and at least 44px tall. This is an adjustment to `DESIGN.md`'s "bottom tab bar", which is silent on shape: make it the inset capsule, not a full-bleed bar.
- **The round button.** Reserve the floating round button to the right of the capsule for the one action that matters on the phone, "Scan" (check in or out), shown only when there is a shift today within the scan window. It replaces Linear's "+" and takes the violet accent, because it is the primary action and a state. Hidden otherwise, so the three-things rule holds.
- **Header.** A 28px title in Inter Display on the left and at most one round button on the right (the avatar, opening Account). The pill sub-tabs under it hold the view's own switch: Shifts has Upcoming, Mine, Waitlist; Hours has This term, History, Requests; Leaderboard has My grade, School. The filter icon lives inside the active pill and appears only when the view has filters.
- **Bottom sheets, floating.** Details and choices open as a rounded sheet from the bottom with a visible dimmed page behind and a grabber, not a modal and not full screen: a shift detail sheet (time, place, spots left, who else, one sticky "Sign up" button), the cancel confirmation, the hours request form. Sheets have three heights (peek, half, full), drag down to dismiss, and tap the dim area to dismiss. The account and club switcher is Linear's navigation-sheet pattern, a short floating card of rows, which here only holds Account, Club and Sign out.
- **Lists.** The same row as desktop in a phone proportion: 56px minimum height, a state glyph at left, the title at 16px, one dim line of time and place beneath, the count or hours right-aligned, no cards and no hairlines between groups except a day header. Day headers are sticky and collapsible. Pull to refresh is the only list gesture to ship in the first pass.
- **Gestures (Gatsby's own, not observed in Linear).** Swipe right on a shift row to sign up and left to cancel, each with an Undo toast, plus tap to open the sheet; edge-swipe back inside sheets; no custom gesture that has no visible button equivalent. Haptics only on sign-up success, scan success and waitlist promotion.
- **Empty states.** Keep the one-sentence form and drop the illustration (ADR 0010): "No shifts you signed up for. Browse Upcoming." with the link as the action. Linear shows no button on mobile and the student needs one.
- **Dark mode.** Linear's phone is dark-only in these frames. Gatsby follows the system setting from the same tokens, light by default for the pilot.

## What not to copy

Reviews, Drafts, Workspace, Teams and Favorites tabs, the create menu of four object types, the Agent entry, and the star and subscribe metaphors. A student never creates anything but a signup, a scan, and an hours request.

## Open questions

Whether Linear's capsule hides on scroll, how its sheets behave under drag, and what its list rows and detail look like on a populated account were not captured. A second pass with a populated workspace on the phone is cheap and should record rows, the issue detail screen, the swipe actions and the keyboard sheet.
