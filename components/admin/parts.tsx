import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

const box = "mt-1.5 block w-full rounded-[14px] border-2 border-line bg-page px-3.5 py-2 font-normal focus:border-ink focus:outline-none";

type Field = { label: string };
export const Input = ({ label, className, ...rest }: ComponentProps<"input"> & Field) => (
  <label className={cn("block font-semibold", className)}>{label}<input className={cn(box, "min-h-12")} {...rest} /></label>
);
export const Area = ({ label, className, ...rest }: ComponentProps<"textarea"> & Field) => (
  <label className={cn("block font-semibold", className)}>{label}<textarea className={cn(box, "resize-y leading-normal")} {...rest} /></label>
);
export const Select = ({ label, options, ...rest }: ComponentProps<"select"> & Field & { options: readonly string[] }) => (
  <label className="block font-semibold">{label}<select className={cn(box, "min-h-12")} {...rest}>{options.map((o) => <option key={o}>{o}</option>)}</select></label>
);

export const TextButton = ({ className, ...rest }: ComponentProps<"button">) => (
  <button type="button" className={cn("min-h-11 px-2 font-semibold underline underline-offset-4 disabled:opacity-35", className)} {...rest} />
);
export const Chip = ({ on, ...rest }: ComponentProps<"button"> & { on: boolean }) => (
  <button type="button" aria-pressed={on} className="min-h-11 rounded-full border-2 border-line px-4 font-semibold hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-page" {...rest} />
);

export const Panel = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="grid gap-5">
    <h2 className="text-[42px] sm:text-5xl">{title}</h2>
    {note && <p>{note}</p>}
    {children}
  </section>
);
export const threeAcross = "grid gap-3.5 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]";
