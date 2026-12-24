import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { box } from "./ui";

export type Named = { value: string; name: string };
/** What is saved, and the words shown for it. A record with an id and a name can be passed as it is. */
export type Choice = readonly [value: string, name: string] | Named | { id: string; name: string };
const pair = (choice: Choice) => ("value" in choice ? [choice.value, choice.name] : "id" in choice ? [choice.id, choice.name] : choice);

/** A labelled menu. `empty` adds a first choice that saves nothing. */
export const Pick = ({ label, options, empty, className, ...rest }: ComponentProps<"select"> & { label: string; options: readonly Choice[]; empty?: string }) => (
  <label className={cn("block text-sm font-semibold", className)}>
    {label}
    <select className={cn(box, "min-h-11 text-base")} {...rest}>
      {empty !== undefined && <option value="">{empty}</option>}
      {options.map(pair).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>
  </label>
);
