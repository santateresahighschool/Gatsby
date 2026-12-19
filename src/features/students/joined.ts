// Who has signed in with the join link. A row with no word on it (a demo or older read) is never called not joined.
export const notJoined = (s: { joined?: boolean }) => s.joined === false;
export const notJoinedCount = (list: { joined?: boolean }[]) => list.filter(notJoined).length;
