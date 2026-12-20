// Dragging on an empty part of a day sizes a new shift in 15 minute steps; a plain click keeps the one hour default.
export const STEP = 15;
// Pointer travel under this many pixels is a click, so a shaky hand does not make a 15 minute shift.
export const SLOP = 4;

// A finger must rest this many milliseconds on an empty day before a drag sizes a shift; moving sooner scrolls the page as usual.
export const HOLD = 350;

export type Drag = { start: number; end: number };

const snapDown = (m: number) => Math.floor(m / STEP) * STEP;
const snapUp = (m: number) => Math.ceil(m / STEP) * STEP;

// Minutes since midnight for a pointer offset inside the day column; top is the first grid minute, hour the pixel height of one hour.
export const minuteAt = (y: number, top: number, hour: number) => top + (y / hour) * 60;

// The span covered between where the press began and where the pointer is now, in either direction, at least one step long and kept inside the grid.
export function dragSpan(from: number, to: number, top: number, bottom: number): Drag {
  const a = Math.min(from, to);
  const b = Math.max(from, to);
  const start = Math.min(Math.max(top, snapDown(a)), bottom - STEP);
  const end = Math.min(bottom, Math.max(snapUp(b), start + STEP));
  return { start, end };
}

// What a finger that rests without moving gets: the one hour a click gives, from the step under it.
export const holdSpan = (at: number, top: number, bottom: number): Drag => {
  const from = snapDown(at);
  return dragSpan(from, from + 60, top, bottom);
};
