// A spinner gate (DESIGN.md Motion): show only after `wait` ms of being busy, then stay at least
// `min` ms, so a fast save never flashes and a slow one never blinks. useDelayed wraps it for React.
export function gate(onChange: (shown: boolean) => void, wait = 200, min = 400) {
  let shown = false;
  let since = 0;
  let t: ReturnType<typeof setTimeout> | null = null;
  const clear = () => {
    if (t) clearTimeout(t);
    t = null;
  };
  const flip = (v: boolean) => {
    t = null;
    shown = v;
    if (v) since = Date.now();
    onChange(v);
  };
  return {
    set(busy: boolean) {
      clear();
      if (busy && !shown) t = setTimeout(() => flip(true), wait);
      else if (!busy && shown) {
        const left = min - (Date.now() - since);
        if (left <= 0) flip(false);
        else t = setTimeout(() => flip(false), left);
      }
    },
    stop: clear,
  };
}
