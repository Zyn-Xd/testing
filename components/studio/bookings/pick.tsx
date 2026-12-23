import type { ComponentProps } from "react";

/** A labelled menu whose choices have a value and a name, such as clients. */
export const Pick = ({ label, options, empty, ...rest }: ComponentProps<"select"> & { label: string; options: readonly { value: string; name: string }[]; empty?: string }) => (
  <label className="block text-sm font-semibold">
    {label}
    <select className="mt-1 block min-h-11 w-full rounded-[10px] border border-line bg-field px-3 py-2 text-base font-normal transition-colors hover:border-soft focus:border-ink focus:outline-2 focus:outline-offset-0 focus:outline-ink/15" {...rest}>
      {empty !== undefined && <option value="">{empty}</option>}
      {options.map((option) => <option key={option.value} value={option.value}>{option.name}</option>)}
    </select>
  </label>
);
