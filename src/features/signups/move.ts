// A move is two server batches (add to the new shift, then remove from the old one) behind one toast and one Undo.
// The remove needs its own request id, and a replayed move must replay the same remove, so it is derived from the add's id.
export const sibling = (id: string) => ((parseInt(id[0], 16) + 1) % 16).toString(16) + id.slice(1);

export const movedLabel = (names: string[], title: string) => `Moved ${names.length === 1 ? names[0] : `${names.length} students`} to ${title}`;
