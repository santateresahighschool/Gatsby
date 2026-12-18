import Image from "next/image";
import styles from "./partners.module.css";

// [file, name, width/height]. The owner's team has worked with these organizations, in the owner's order; no claim that they use Gatsby (ADR 0038). Canvas is an integration and sits in the wall with Instructure's permission.
const LOGOS = [
  ["microsoft.svg", "Microsoft", 4.69],
  ["yc.svg", "Y Combinator", 4.88],
  ["harvard.svg", "Harvard University", 3.64],
  ["canvas.png", "Canvas by Instructure", 3.41],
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

function Row({ hidden }: { hidden?: boolean }) {
  return (
    <ul aria-hidden={hidden} className="flex shrink-0 items-center">
      {LOGOS.map(([file, name, ratio]) => {
        const h = Math.min(36, Math.round(Math.sqrt(AREA / ratio)));
        const w = Math.round(h * ratio);
        return (
          <li key={file} className="mr-16 flex h-12 items-center lg:mr-24">
            <Image src={`/home/logos/${file}`} alt={hidden ? "" : name} width={w} height={h} unoptimized style={{ width: w }} className="h-auto max-w-none saturate-[1.3]" />
          </li>
        );
      })}
    </ul>
  );
}

// The wall under the hero: official marks in color on one endless belt that drifts left to right, two copies of the row so the loop has no seam. Reduced motion pauses it.
export function Partners() {
  return (
    <section aria-labelledby="partners" className="mt-16 lg:mt-20">
      <h2 id="partners" className="sr-only">
        Organizations we have worked with
      </h2>
      <div className={styles.wall}>
        <div className={styles.belt}>
          <Row />
          <Row hidden />
        </div>
      </div>
      <p className="mt-8 text-[15px] text-ink-2">and everything your student body runs on</p>
    </section>
  );
}
