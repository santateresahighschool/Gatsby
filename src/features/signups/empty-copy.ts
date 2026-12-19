// What an empty Signups list says: each tab names what it is missing, so a quiet Needs attention reads as good news and a
// brand-new school reads as "nothing yet". A shift filter keeps the plain line because its button assigns people.
export function emptyLine(view: string, shiftFiltered: boolean) {
  if (shiftFiltered) return "No signups here.";
  if (view === "attention") return "Nothing needs attention.";
  if (view === "upcoming") return "No upcoming signups.";
  if (view === "missing") return "Nobody is missing a check-out.";
  return "No signups yet.";
}
