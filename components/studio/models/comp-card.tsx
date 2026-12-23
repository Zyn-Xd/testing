import { measurementFacts } from "@/lib/platform/models/facts";
import type { Measurements } from "@/lib/platform/models/types";

// The site's print styles look for #comp and .flip. On screen both sides are shown at once, so the turning is switched off.
const face = "flip-face relative h-[640px] transform-none overflow-hidden rounded-[28px] backface-visible";

/** Both sides of a comp card, given the addresses of its photos. `blank` is what to say when there are no measurements. It has to sit straight inside <main> to print. */
export function CompCard({ name, agency, cover, others, measurements, blank }: { name: string; agency: string; cover?: string; others: string[]; measurements: Measurements | null; blank?: string }) {
  const facts = measurements ? measurementFacts(measurements) : [];
  return (
    <section id="comp" aria-label={`Comp card for ${name}`}>
      <div className="flip">
        <div className="flip-inner grid transform-none gap-5 transform-flat lg:grid-cols-2">
          <div className={`${face} bg-plum text-white`}>
            {cover && <img src={cover} alt={`${name}, cover photo`} className="size-full object-cover object-[50%_20%]" />}
            <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-plum to-transparent p-7 pt-20">
              <h2 className="text-6xl wrap-anywhere">{name}</h2>
              <p className="mt-2">{agency}</p>
            </div>
          </div>
          <div className={`${face} flip-back flex flex-col gap-5 bg-white p-6 text-plum ring-2 ring-line`}>
            {others.length > 0 && <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 auto-rows-[minmax(0,1fr)]">{others.map((src, i) => <img key={src} src={src} alt={`${name}, portfolio photo ${i + 1}`} className="size-full rounded-2xl object-cover object-[50%_20%]" />)}</div>}
            {facts.length > 0 ? <dl className="grid grid-cols-2 gap-x-5 gap-y-1 text-[15px]">{facts.map(([name, value]) => <div key={name} className="flex flex-wrap justify-between gap-x-2 border-b border-rose"><dt>{name}</dt><dd className="font-semibold">{value}</dd></div>)}</dl> : blank && <p>{blank}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
