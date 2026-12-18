# 0014 Reminders go by text, and the leaderboard is visible only inside the roster

Status: accepted, 2026-12-18. Owner decision (Josh) recorded the same day. Provider research is from public pricing and carrier pages read the same day.

## Decision

Shift reminders go by transactional SMS, for example "Hey, just as a reminder, you have After-school help tomorrow 3:00 in Rm 204". Email is not the reminder channel, because students do not read it. A student receives texts only after opting in by entering their own phone number in Gatsby.

The leaderboard is visible only to people signed in with Google whose account is verified on the roster (ADR 0003). Names appear only inside the roster and never on a public page, so there is no anonymous or guest view of it.

## Provider and sender type

Telnyx, sending from an A2P 10DLC local number registered under a standard brand with an EIN, on the Low Volume Mixed campaign type.

- Price: $0.004 per message segment plus a per-carrier fee passed through at cost (AT&T $0.0035, T-Mobile $0.0045, Verizon $0.005, some carriers none), so about $0.0085 per one-segment text at worst. A number is $1 a month and the Low Volume Mixed campaign is $1.50 a month. One time, the brand is $4.50 and the campaign vetting is $15.
- Monthly cost: about $7 at 500 texts and about $20 at 2,000 texts. Keep each text to one GSM-7 segment (160 characters, no emoji) or the segment count doubles.
- Why not the others: Twilio lists $0.0083 before carrier fees, so about 45% more per text at the same registration, and Sinch and Vonage are third-party-quoted near $0.0078. AWS End User Messaging is about the same all-in as Telnyx (Amazon's own Connect appendix says $0.0088) with a $2 low-volume campaign, so no cheaper. Plivo gates SMS behind a $1,000 a month plan. Textbelt has no published price and no stated registration. A toll-free number would drop the campaign fee but also needs the EIN and a 1 to 2 week verification, and a short code is $1,000 a quarter.
- A sole-proprietor registration is not allowed here. It is for individuals with no EIN, Telnyx rejects names that contain words like School or Club, and registering a school program under a person's name would misstate who is sending. The brand must be a legal entity with an EIN: the ASB if it holds its own, otherwise the district.
- Time to first live text is about one to two weeks once the entity and its EIN are chosen: brand registration, then campaign review (Telnyx quotes 2 to 3 business days, longer after a rejection), then a number assigned to the campaign.

## Consent we must follow

- Texts are informational (a reminder for something the student signed up for), so TCPA prior express consent is the bar, and the FCC has said a number a parent or student gives a school as a contact covers messages closely tied to school activities. The sender carries the burden of proof, so Gatsby stores who opted in, when, from what screen and with what wording.
- Opt-in is the student entering their own number, ticking a plain checkbox that says what they will get, how often, that message and data rates may apply, and that STOP cancels, then confirming with a texted code. Nothing is sent to a number that has not been confirmed.
- STOP and any clear equivalent end all texts at once, with one confirmation message. HELP always answers. Opt-outs are recorded in Gatsby and honored on every channel, and withdrawing in the app works the same as texting STOP.
- Texts are sent only between 8 a.m. and 9 p.m. Pacific, and shift reminders go out during the school day or early evening.
- Minors: whether a minor's own consent satisfies the TCPA is unsettled in the courts, so for students under 18 (everyone here) we also record a parent or guardian acknowledgment, collected through the school's existing consent paperwork or a link the parent opens. Under 13 does not apply to a high school, and if it ever does, collecting a phone number online needs verifiable parental consent under COPPA. The district's counsel confirms the wording and California student privacy rules before launch.
- No phone numbers, names or message logs in this public repo. Numbers live in the Supabase project on the school's account (ADR 0009).

## Only Josh can do

- Decide which legal entity registers as the sender (the ASB under its own EIN, or the district) and get that entity's sign-off on texting students.
- Provide the entity's legal name, EIN, address and a contact, and hold the Telnyx account and card under that entity's name.
- Get the parent or guardian consent wording approved.

## Revisit if

Volume passes a few thousand texts a month or Telnyx fees change materially, in which case compare again. If the district already runs a texting vendor, using it may replace this.
