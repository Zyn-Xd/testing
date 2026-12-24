import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { PublicModel } from "@/lib/platform/castings/types";
import { measurementFacts } from "@/lib/platform/models/facts";

const FIRST = 5;

/** `path` is where this package's photos come from. What a client sees of one model: photos with the cover first, then measurements and whatever goes under them. */
export function ModelLook({ path, model, children }: { path: string; model: PublicModel; children: ReactNode }) {
  const { name, photos, measurements } = model;
  const src = (id: string) => `/api/${path}/photos/${id}`;
  const picture = ({ id }: PublicModel["photos"][number], index: number) => (
    <a key={id} href={src(id)} target="_blank" rel="noreferrer" className={cn("block", index === 0 && "col-span-full")}>
      <img src={src(id)} srcSet={`${src(id)}?size=small 480w, ${src(id)} 1400w`} sizes={index ? "(min-width: 1024px) 130px, 45vw" : "(min-width: 1024px) 540px, 90vw"} alt={`${name}, photo ${index + 1} of ${photos.length}. Opens larger in a new tab.`} loading="lazy" decoding="async" className="aspect-4/5 w-full rounded-[14px] bg-line object-cover object-[50%_20%]" />
    </a>
  );
  const grid = "grid grid-cols-2 gap-3 sm:grid-cols-4";
  const rest = photos.slice(FIRST);
  return (
    <div className={cn("mt-5 grid items-start gap-x-10 gap-y-6", photos.length > 0 && "lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]")}>
      {photos.length > 0 && (
        <div>
          <div className={grid}>{photos.slice(0, FIRST).map(picture)}</div>
          {rest.length > 0 && (
            <details className="mt-3">
              <summary className="min-h-11 cursor-pointer py-2.5 font-semibold underline underline-offset-4">{rest.length} more {rest.length === 1 ? "photo" : "photos"} of {name}</summary>
              <div className={cn(grid, "mt-2")}>{rest.map((photo, i) => picture(photo, i + FIRST))}</div>
            </details>
          )}
        </div>
      )}
      <div className="lg:sticky lg:top-6">
        {measurements && (
          <dl className="mb-6 grid grid-cols-2 gap-x-6 gap-y-3">
            {measurementFacts(measurements).map(([label, value]) => <div key={label}><dt className="text-soft">{label}</dt><dd className="font-semibold wrap-anywhere">{value}</dd></div>)}
          </dl>
        )}
        {children}
      </div>
    </div>
  );
}
