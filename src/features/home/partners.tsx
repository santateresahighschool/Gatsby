import Image from "next/image";
import { cn } from "@/lib/cn";

// [file, name, width/height]. The owner's team has worked with these organizations, in the owner's order; no claim that they use Gatsby (ADR 0038). Canvas is an integration and sits in the wall with Instructure's permission.
const LOGOS = [
  ["microsoft.svg", "Microsoft", 4.69],
  ["yc.svg", "Y Combinator", 4.88],
  ["harvard.svg", "Harvard University", 3.64],
  ["canvas.svg", "Canvas by Instructure", 3.94],
  ["stanford.svg", "Stanford University", 4.77],
  ["mit.svg", "MIT", 1.78],
  ["berkeley.svg", "UC Berkeley", 3.67],
  ["columbia.svg", "Columbia University", 6.57],
  ["yale.svg", "Yale University", 2.31],
  ["princeton.svg", "Princeton University", 3.49],
  ["caltech.svg", "Caltech", 4.15],
  ["jhu.svg", "Johns Hopkins University", 5.81],
  ["emory.svg", "Emory University", 3.85],
  ["northwestern.svg", "Northwestern University", 7.45],
  ["usc.svg", "University of Southern California", 4.64],
  ["cu.svg", "University of Colorado Boulder", 10.9],
  ["nepc.png", "National Education Policy Center", 3.02],
] as const;

// Every mark gets about the same visual area, capped at 36px tall so squarish crests do not shout.
const AREA = 3600;

// The wall under the hero: official marks with a little of their color, one static centered wall that wraps into centered rows at every width.
export function Partners() {
  return (
    <section aria-labelledby="partners" className="mt-16 lg:mt-20">
      <h2 id="partners" className="sr-only scroll-mt-24">
        Organizations we have worked with
      </h2>
      <ul className="mx-auto grid max-w-[1040px] grid-flow-dense grid-cols-2 justify-items-center gap-x-6 gap-y-4 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-12 sm:gap-y-6 lg:gap-x-16 lg:gap-y-8">
        {LOGOS.map(([file, name, ratio]) => {
          const h = Math.min(36, Math.round(Math.sqrt(AREA / ratio)));
          const w = Math.round(h * ratio);
          return (
            <li key={file} className={cn("flex h-10 items-center sm:h-12", ratio > 8 && "col-span-2 sm:col-auto")}>
              <Image src={`/home/logos/${file}`} alt={name} width={w} height={h} unoptimized style={{ "--w": `${w}px` } as React.CSSProperties} className="h-auto w-[calc(var(--w)*0.7)] max-w-none saturate-[0.5] sm:w-[var(--w)]" />
            </li>
          );
        })}
      </ul>
      <p className="mt-8 text-center text-[15px] text-ink-2">and everything your student body runs on</p>
    </section>
  );
}
