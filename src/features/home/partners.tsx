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

// Phones show these four in a tidy pair of rows and open the rest on request; wider screens always show the whole wall.
const SHOWN = new Set(["microsoft.svg", "canvas.svg", "berkeley.svg", "stanford.svg"]);

// The wall under the hero: official marks with a little of their color. Desktop is one centered wall; phones get a compact two-column block in the owner's order of four, with a quiet link that opens the rest in place.
// It ships no JavaScript: the link is a label for a hidden checkbox, and the section shows the rest once it is checked.
export function Partners() {
  const row = ([file, name, ratio]: (typeof LOGOS)[number]) => {
    const h = Math.min(36, Math.round(Math.sqrt(AREA / ratio)));
    const w = Math.round(h * ratio);
    return (
      <li key={file} className={`h-12 items-center justify-center sm:w-auto ${SHOWN.has(file) ? "flex" : "hidden group-has-[#all-partners:checked]:flex sm:flex"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static SVG marks at fixed sizes; next/image would only add client JS */}
        <img src={`/home/logos/${file}`} alt={name} width={w} height={h} loading="lazy" decoding="async" style={{ width: w }} className="h-auto max-w-full saturate-[0.5]" />
      </li>
    );
  };
  return (
    <section aria-labelledby="partners" className="group mt-16 lg:mt-20">
      <h2 id="partners" className="sr-only scroll-mt-24">
        Organizations we have worked with
      </h2>
      <ul className="mx-auto grid max-w-[420px] grid-cols-2 justify-items-center gap-x-6 gap-y-2 sm:flex sm:max-w-[920px] sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-12 sm:gap-y-6 lg:gap-x-16 lg:gap-y-8">
        {LOGOS.map(row)}
      </ul>
      <input id="all-partners" type="checkbox" className="peer sr-only checked:hidden sm:hidden" />
      <label htmlFor="all-partners" className="mx-auto mt-4 flex min-h-11 w-fit cursor-pointer items-center text-[15px] text-ink-2 underline decoration-line underline-offset-4 peer-checked:hidden peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink hover:text-ink sm:hidden">
        See all partners
      </label>
      <p className="mt-8 hidden text-center text-[15px] text-ink-2 sm:block">and everything your student body runs on</p>
    </section>
  );
}
