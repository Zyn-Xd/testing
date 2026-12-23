"use client";

import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

type Option = { value: string; label: string; icon?: IconName };
type Props = { legend: string; name: string; options: Option[]; chosen: string[]; onChoose: (value: string) => void; many?: boolean; cards?: boolean };

/** A group of options shown as pills, or as cards with icons. */
export function Choices({ legend, name, options, chosen, onChoose, many, cards }: Props) {
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">{legend}</legend>
      <div className={cards ? "grid grid-cols-[repeat(auto-fit,minmax(6.5rem,1fr))] gap-2.5 sm:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]" : "flex flex-wrap gap-2.5"}>
        {options.map(({ value, label, icon }) => (
          <label key={value} className={cn("group relative cursor-pointer", cards && "max-sm:last:col-span-full")}>
            <input type={many ? "checkbox" : "radio"} name={name} value={value} checked={chosen.includes(value)} onChange={() => onChoose(value)} className="peer absolute inset-0 size-full cursor-pointer opacity-0" />
            <span
              className={cn(
                "flex border-2 border-[#dccfd6] font-semibold transition duration-250 ease-spring group-hover:-translate-y-[3px] group-hover:border-plum peer-checked:border-plum peer-checked:bg-plum peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-red",
                cards ? "min-h-24 flex-col items-start justify-between rounded-[20px] p-3 text-base sm:min-h-28 sm:p-4 sm:text-[17px]" : "min-h-[46px] items-center gap-2.5 rounded-full px-[18px] py-[9px]",
              )}
            >
              {icon && <Icon name={icon} className="text-[27px]" />}
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
