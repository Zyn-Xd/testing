import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** A menu whose choices are saved under a different value from the one shown. */
export const Pick = ({ label, choices, className, ...rest }: ComponentProps<"select"> & { label: string; choices: readonly (readonly [value: string, label: string])[] }) => (
  <label className={cn("block font-semibold", className)}>
    {label}
    <select className="mt-1.5 block min-h-12 w-full rounded-[14px] border-2 border-line bg-page px-3.5 py-2 font-normal focus:border-ink focus:outline-none" {...rest}>
      {choices.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
    </select>
  </label>
);
