import { ThreadArc } from "./wordmark";

// What a tap shows while a sheet or dialog's code is still arriving: the same dimmed scrim, with the thread arc turning.
export function SheetLoading() {
  return (
    <div role="status" aria-label="Loading" className="overlay fixed inset-0 z-40 grid place-items-center text-ink">
      <ThreadArc className="size-6" />
    </div>
  );
}
