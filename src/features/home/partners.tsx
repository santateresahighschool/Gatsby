// [file, name]. The owner's team has worked with these organizations, in the owner's order; no claim that they use Gatsby (ADR 0038). Canvas is an integration and sits in the wall with Instructure's permission.
const LOGOS = [
  ["microsoft.svg", "Microsoft"],
  ["canvas.svg", "Canvas by Instructure"],
  ["nepc.png", "National Education Policy Center"],
  ["mit.svg", "MIT"],
  ["stanford.svg", "Stanford University"],
  ["yale.svg", "Yale University"],
] as const;

// The wall under the hero: six official marks pushed to one ink color at 60%, all the same height, three to a row on phones and one centered row on wide screens. It ships no JavaScript.
export function Partners() {
  return (
    <section aria-labelledby="partners" className="mt-16 lg:mt-20">
      <h2 id="partners" className="sr-only scroll-mt-24">
        Organizations we have worked with
      </h2>
      <ul className="mx-auto grid max-w-[420px] grid-cols-3 items-center justify-items-center gap-x-4 gap-y-6 sm:flex sm:max-w-none sm:flex-wrap sm:justify-center sm:gap-x-12 sm:gap-y-8 lg:gap-x-12">
        {LOGOS.map(([file, name]) => (
          <li key={file} className="flex h-9 w-full items-center justify-center sm:w-auto">
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny static marks at fixed heights; next/image would only add client JS */}
            <img src={`/home/logos/${file}`} alt={name} loading="lazy" decoding="async" className="h-6 w-auto max-w-full object-contain opacity-60 brightness-0 sm:h-9" />
          </li>
        ))}
      </ul>
    </section>
  );
}
