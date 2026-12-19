// The console frame under the hero. The server renders the live preview, so it is on screen at first paint and the browser only hydrates its clicks (ADR 0051).
import { ConsoleDemo } from "./console-demo";
import s from "./console-stage.module.css";

export function ConsoleStage() {
  return (
    <div>
      <a href="#partners" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-20 focus:rounded-full focus:bg-ink focus:px-4 focus:py-3 focus:text-bg">
        Skip demo
      </a>
      <div className={s.frame} role="group" aria-label="The Gatsby console, open for clicking through">
        <div className={`${s.screen} overflow-hidden rounded-[10px] border border-line bg-bg`}>
          <ConsoleDemo />
        </div>
      </div>
    </div>
  );
}
