type Scroller = { scrollTop: number };

// Puts a scroll position back once the page is tall enough to hold it. The page may still be a skeleton or waiting on a slow network, so it keeps trying
// for `frames` animation frames (about 3 seconds) and returns a function that stops it.
export function restoreScroll(el: Scroller, top: number, raf: (f: () => void) => number, cancel: (id: number) => void, frames = 180) {
  let n = 0;
  let id = 0;
  let stopped = false;
  const step = () => {
    if (stopped) return;
    el.scrollTop = top;
    if (Math.abs(el.scrollTop - top) < 2 || ++n >= frames) return;
    id = raf(step);
  };
  step();
  return () => {
    stopped = true;
    cancel(id);
  };
}
