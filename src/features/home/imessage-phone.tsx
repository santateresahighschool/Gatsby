// The texts section's picture: a phone in a messages app, drawn in HTML, CSS and SVG (no Apple assets), showing a shift reminder, a one-letter cancel and the waitlist hand-off. Only the last message moves (vignettes.module.css).
import { cn } from "@/lib/cn";
import { Mark } from "@/ui/wordmark";
import m from "./imessage.module.css";
import s from "./vignettes.module.css";

function StatusIcons() {
  return (
    <span className={m.icons}>
      <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor">
        <rect x="0" y="7" width="3" height="4" rx="0.8" />
        <rect x="4.5" y="5" width="3" height="6" rx="0.8" />
        <rect x="9" y="2.5" width="3" height="8.5" rx="0.8" />
        <rect x="13.5" y="0" width="3" height="11" rx="0.8" />
      </svg>
      <svg width="15" height="11" viewBox="0 0 15 11" fill="currentColor">
        <path d="M7.5 2.2c2.1 0 4 .8 5.5 2.1l1.2-1.3A9.6 9.6 0 0 0 7.5.4 9.6 9.6 0 0 0 .8 3l1.2 1.3a8 8 0 0 1 5.5-2.1Z" />
        <path d="M7.5 5.6c1.2 0 2.3.4 3.2 1.2L11.9 5.5a6.4 6.4 0 0 0-8.8 0l1.2 1.3c.9-.8 2-1.2 3.2-1.2Z" />
        <path d="M7.5 8.4 9.4 6.9a3 3 0 0 0-3.8 0Z" transform="translate(0 2)" />
      </svg>
      <svg width="25" height="12" viewBox="0 0 25 12" fill="none">
        <rect x="0.5" y="0.5" width="21" height="11" rx="3.5" stroke="currentColor" opacity="0.4" />
        <rect x="2" y="2" width="18" height="8" rx="2" fill="currentColor" />
        <path d="M23 4v4c.8-.3 1.3-1.1 1.3-2S23.8 4.3 23 4Z" fill="currentColor" opacity="0.4" />
      </svg>
    </span>
  );
}

export function ImessagePhone() {
  return (
    <div aria-hidden className={cn(m.phone, "select-none")}>
      <div className={m.screen}>
        <span className={m.island} />
        <div className={m.status}>
          <span>9:41</span>
          <StatusIcons />
        </div>
        <div className={m.head}>
          <span className={cn(m.round, m.back)}>
            <svg width="9" height="14" viewBox="0 0 9 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 1 1.5 7 7 13" />
            </svg>
          </span>
          <span className={cn(m.round, m.video)}>
            <svg width="17" height="12" viewBox="0 0 17 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <rect x="1" y="1.5" width="10.5" height="9" rx="2.2" />
              <path d="m11.5 5 4-2.5v7l-4-2.5Z" />
            </svg>
          </span>
          <span className={m.avatar}>
            <Mark className="h-[14px]" />
          </span>
          <span className={m.name}>
            Gatsby
            <svg width="6" height="9" viewBox="0 0 6 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="m1.5 1 3.2 3.5L1.5 8" />
            </svg>
          </span>
        </div>
        <div className={m.thread}>
          <span className={m.day}>Yesterday 6:00 PM</span>
          <span className={m.in}>Gatsby: Concessions, gym lobby, tomorrow 5:00. See you there.</span>
          <span className={m.day}>Today 7:10 PM</span>
          <span className={m.in}>Gatsby: you never checked out of Concessions. When did you leave?</span>
          <span className={m.out}>4:30pm</span>
          <span className={m.read}>Read 7:12 PM</span>
          <span className={cn(m.in, s.bubble)}>Gatsby: got it, 4:30 PM. Mr. Pham will confirm your hours.</span>
        </div>
        <div className={m.bar}>
          <span className={m.plus}>
            <svg width="12" height="12" viewBox="0 0 12 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M6 1v10M1 6h10" />
            </svg>
          </span>
          <span className={m.field}>Message</span>
        </div>
        <span className={m.home} />
      </div>
    </div>
  );
}
