import { useId } from "react";
import type { Art } from "./types";

// Our own line drawings of each tap on the Home Screen page, one crop of a phone screen per step. Only the thing to tap carries a
// label and the violet ring or outline; everything around it is a grey bar, so a drawing never goes stale when a menu reorders.

const W = 240;
const H = 160;

function Screen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="h-auto w-full">
      <rect x="0.5" y="0.5" width={W - 1} height={H - 1} rx="16" className="fill-panel stroke-line" />
      {children}
    </svg>
  );
}

const Bar = ({ x, y, w, h = 6 }: { x: number; y: number; w: number; h?: number }) => <rect x={x} y={y} width={w} height={h} rx={h / 2} className="fill-line" />;

const Tap = ({ x, y, r = 17 }: { x: number; y: number; r?: number }) => <circle cx={x} cy={y} r={r} strokeWidth="2" className="fill-accent/10 stroke-accent" />;

const Text = ({ x, y, children, anchor = "start", tone = "fill-ink", bold }: { x: number; y: number; children: string; anchor?: "start" | "middle" | "end"; tone?: string; bold?: boolean }) => (
  <text x={x} y={y} fontSize="11" textAnchor={anchor} fontWeight={bold ? 600 : 400} className={tone}>
    {children}
  </text>
);

// The square with an arrow out of its top, centred on x, y.
const ShareGlyph = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x - 7} ${y - 8})`} fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="stroke-ink">
    <path d="M4 7H2.5v8.5h9V7H10M7 1v9M4.5 3.5 7 1l2.5 2.5" />
  </g>
);

const PlusSquare = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x - 7} ${y - 7})`} fill="none" strokeWidth="1.6" strokeLinecap="round" className="stroke-ink">
    <rect x="1" y="1" width="12" height="12" rx="3" />
    <path d="M7 4.5v5M4.5 7h5" />
  </g>
);

const Dots = ({ x, y, vertical }: { x: number; y: number; vertical?: boolean }) => (
  <g className="fill-ink">
    {[-5, 0, 5].map((d) => (
      <circle key={d} cx={vertical ? x : x + d} cy={vertical ? y + d : y} r="1.6" />
    ))}
  </g>
);

function Icon({ x, y, size = 40 }: { x: number; y: number; size?: number }) {
  const id = useId();
  return (
  <>
    <clipPath id={id}>
      <rect x={x} y={y} width={size} height={size} rx={size * 0.23} />
    </clipPath>
    <image href="/icon-192.png" x={x} y={y} width={size} height={size} clipPath={`url(#${id})`} />
    <rect x={x} y={y} width={size} height={size} rx={size * 0.23} fill="none" className="stroke-line" />
  </>
  );
}

const Page = () => (
  <>
    <Bar x={24} y={24} w={120} h={10} />
    <Bar x={24} y={46} w={192} />
    <Bar x={24} y={60} w={168} />
    <Bar x={24} y={74} w={180} />
  </>
);

const ART: Record<Art, { title: string; draw: React.ReactNode }> = {
  "safari-more": {
    title: "Safari's address bar at the bottom of the screen, with the three dots button at its right",
    draw: (
      <>
        <Page />
        <circle cx="32" cy="128" r="16" className="fill-bg stroke-line" />
        <path d="M35 122l-6 6 6 6" fill="none" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="stroke-ink-3" />
        <rect x="56" y="112" width="128" height="32" rx="16" className="fill-bg stroke-line" />
        <Text x={120} y={132} anchor="middle" tone="fill-ink-2">lhs.ourgatsby.com</Text>
        <circle cx="208" cy="128" r="16" className="fill-bg stroke-line" />
        <Dots x={208} y={128} />
        <Tap x={208} y={128} r={20} />
      </>
    ),
  },
  "safari-menu": {
    title: "The menu above the three dots, with Share at the top",
    draw: (
      <>
        <rect x="72" y="14" width="152" height="132" rx="14" className="fill-bg stroke-line" />
        <rect x="80" y="22" width="136" height="30" rx="8" strokeWidth="1.5" className="fill-wash stroke-accent" />
        <ShareGlyph x={96} y={37} />
        <Text x={112} y={41} bold>Share</Text>
        {[66, 92, 118].map((y) => (
          <g key={y}>
            <Bar x={90} y={y} w={12} h={12} />
            <Bar x={112} y={y + 3} w={y === 92 ? 72 : 88} />
          </g>
        ))}
      </>
    ),
  },
  "share-sheet": {
    title: "The share sheet, with Add to Home Screen in its list of actions",
    draw: (
      <>
        {[36, 80, 124, 168].map((x) => (
          <rect key={x} x={x - 16} y="16" width="32" height="32" rx="9" className="fill-line" />
        ))}
        <rect x="16" y="62" width="208" height="86" rx="12" className="fill-bg stroke-line" />
        <Bar x={30} y={78} w={96} />
        <line x1="16" y1="94" x2="224" y2="94" className="stroke-line" />
        <Bar x={30} y={106} w={72} />
        <line x1="16" y1="122" x2="224" y2="122" className="stroke-line" />
        <rect x="20" y="125" width="200" height="20" rx="6" strokeWidth="1.5" className="fill-wash stroke-accent" />
        <Text x={30} y={139} bold>Add to Home Screen</Text>
        <PlusSquare x={204} y={135} />
      </>
    ),
  },
  "add-switch": { title: "The Add to Home Screen screen, with Open as Web App switched on and Add at the top right", draw: <AddScreen /> },
  home: {
    title: "The Gatsby icon on the Home Screen among other apps",
    draw: (
      <>
        {[0, 1, 2, 3].flatMap((c) =>
          [0, 1].map((r) => (c === 1 && r === 0 ? null : <rect key={`${c}${r}`} x={28 + c * 50} y={20 + r * 70} width="36" height="36" rx="9" className="fill-line" />)),
        )}
        <Icon x={78} y={20} size={36} />
        <Text x={96} y={72} anchor="middle">Gatsby</Text>
        <rect x="72" y="14" width="48" height="48" rx="13" strokeWidth="2" className="fill-none stroke-accent" />
      </>
    ),
  },
  "chrome-share": {
    title: "Chrome's address bar at the top of the screen, with the Share button at its right end",
    draw: (
      <>
        <rect x="16" y="16" width="208" height="32" rx="16" className="fill-bg stroke-line" />
        <Text x={32} y={36} tone="fill-ink-2">lhs.ourgatsby.com</Text>
        <ShareGlyph x={202} y={32} />
        <Tap x={202} y={32} />
        <g transform="translate(0 52)">
          <Page />
        </g>
        {[40, 80, 120, 160, 200].map((x) => (
          <Bar key={x} x={x - 7} y={138} w={14} h={10} />
        ))}
      </>
    ),
  },
  "android-menu": {
    title: "Chrome's address bar on Android, with the three dots at the top right",
    draw: (
      <>
        <rect x="16" y="16" width="176" height="32" rx="16" className="fill-bg stroke-line" />
        <Text x={32} y={36} tone="fill-ink-2">lhs.ourgatsby.com</Text>
        <Dots x={214} y={32} vertical />
        <Tap x={214} y={32} />
        <g transform="translate(0 52)">
          <Page />
        </g>
      </>
    ),
  },
  "android-row": {
    title: "Chrome's menu on Android, with Add to home screen in the list",
    draw: (
      <>
        <rect x="64" y="10" width="164" height="140" rx="10" className="fill-bg stroke-line" />
        {[28, 52, 76, 124].map((y) => (
          <g key={y}>
            <Bar x={78} y={y - 6} w={12} h={12} />
            <Bar x={100} y={y - 3} w={y === 52 ? 64 : 84} />
          </g>
        ))}
        <rect x="70" y="86" width="152" height="28" rx="6" strokeWidth="1.5" className="fill-wash stroke-accent" />
        <PlusSquare x={84} y={100} />
        <Text x={100} y={104} bold>Add to home screen</Text>
      </>
    ),
  },
  "android-install": {
    title: "The Install app box, with Install at the bottom right",
    draw: (
      <>
        <rect x="24" y="18" width="192" height="124" rx="16" className="fill-bg stroke-line" />
        <Text x={40} y={42} bold>Install app</Text>
        <Icon x={40} y={56} size={32} />
        <Text x={82} y={76}>Gatsby</Text>
        <Text x={140} y={126} anchor="end" tone="fill-ink-2">Cancel</Text>
        <rect x="150" y="110" width="56" height="24" rx="12" strokeWidth="1.5" className="fill-wash stroke-accent" />
        <Text x={178} y={126} anchor="middle" tone="fill-accent" bold>Install</Text>
      </>
    ),
  },
};

function AddScreen() {
  return (
    <>
      <Text x={20} y={30} tone="fill-ink-2">Cancel</Text>
      <Bar x={88} y={23} w={64} />
      <Text x={220} y={30} anchor="end" tone="fill-accent" bold>Add</Text>
      <Tap x={210} y={26} r={16} />
      <rect x="16" y="46" width="208" height="52" rx="12" className="fill-bg stroke-line" />
      <Icon x={26} y={52} size={40} />
      <Text x={78} y={76}>Gatsby</Text>
      <rect x="16" y="108" width="208" height="36" rx="12" className="fill-bg stroke-line" />
      <Text x={28} y={130}>Open as Web App</Text>
      <rect x="176" y="116" width="36" height="20" rx="10" className="fill-ok" />
      <circle cx="202" cy="126" r="8" className="fill-bg" />
    </>
  );
}

export function StepArt({ art }: { art: Art }) {
  const a = ART[art];
  return <Screen title={a.title}>{a.draw}</Screen>;
}
