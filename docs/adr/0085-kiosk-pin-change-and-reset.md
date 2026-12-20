# 0085 The kiosk PIN is changed or reset from Settings, never from the kiosk

Status: accepted, 2026-12-19. Amends the first-PIN rule in the kiosk's `setPin` action.

## Decision

Settings has a Kiosk PIN section once a PIN exists. Change PIN asks for the current PIN, checked by `change_kiosk_pin` in the database. Reset PIN is for an adviser who forgot it: any signed-in adviser of the school sets a new PIN after one confirm step, with no old PIN, through the existing `set_kiosk_pin`. This is allowed because any adviser of the school could already set the PIN the first time, the PIN is not the lock (Guided Access is), and the alternative was a PIN nobody could ever replace. Both end every unlocked kiosk, so a changed PIN takes effect at once. Neither is offered on the kiosk screen, so someone standing at the iPad cannot replace the PIN.
