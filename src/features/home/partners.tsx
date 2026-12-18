import Image from "next/image";
import { CanvasLogo } from "@/features/home/vignettes";

// [file, name, width/height]. The owner's team has worked with these organizations, in the owner's order; no claim that they use Gatsby (ADR 0038).
const LOGOS = [
  ["microsoft.svg", "Microsoft", 4.69],
  ["yc.svg", "Y Combinator", 4.88],
  ["harvard.svg", "Harvard University", 3.64],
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

// Every mark gets about the same visual area, capped at 32px tall so squarish crests do not shout.
const AREA = 3000;

// The partner wall under the hero: official marks in one muted gray, then Canvas apart as the one integration.
export function Partners() {
  return (
    <section aria-labelledby="partners" className="mt-16 lg:mt-20">
      <h2 id="partners" className="text-[15px] font-medium text-ink-2">
        From teams working with
      </h2>
      <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4 sm:gap-y-12">
        {LOGOS.map(([file, name, ratio]) => {
          const h = Math.min(32, Math.round(Math.sqrt(AREA / ratio)));
          const w = Math.round(h * ratio);
          return (
            <li key={file} className="flex h-10 items-center">
              <Image
                src={`/home/logos/${file}`}
                alt={name}
                width={w}
                height={h}
                unoptimized
                style={{ width: w }}
                className="h-auto max-w-full opacity-60 [filter:grayscale(1)_brightness(0.55)_contrast(1.3)]"
              />
            </li>
          );
        })}
      </ul>
      <p className="mt-12 flex items-center gap-2 text-[15px] text-ink-2">
        Works with <CanvasLogo className="text-ink" />
      </p>
    </section>
  );
}
