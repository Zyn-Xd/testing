import type { Named } from "./pick";

/** Boxes to tick, sent as a list under one name. A long list scrolls inside itself. */
export const Ticks = ({ legend, name, options, on = [], none }: { legend: string; name: string; options: Named[]; on?: string[]; none: string }) => (
  <fieldset className="col-span-full">
    <legend className="text-sm font-semibold">{legend}</legend>
    {options.length ? (
      <div className={`mt-1 grid gap-x-4 rounded-[10px] border border-line bg-field px-3 py-1 sm:grid-cols-2 ${options.length > 12 ? "max-h-[260px] overflow-y-auto" : ""}`}>
        {options.map((option) => <label key={option.value} className="flex min-h-11 items-center gap-2.5 wrap-anywhere"><input type="checkbox" name={name} value={option.value} defaultChecked={on.includes(option.value)} className="size-5 flex-none accent-ink" />{option.name}</label>)}
      </div>
    ) : <p className="mt-1 text-soft">{none}</p>}
  </fieldset>
);
