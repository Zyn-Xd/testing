import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "../ui/icon";

/* The studio's own controls: calmer and tighter than the public site's, because people use them all day. */

/** The look of anything you type or choose in. */
export const box = "mt-1 block w-full rounded-[10px] border border-line bg-field px-3 py-2 font-normal transition-colors hover:border-soft focus:border-ink focus:outline-2 focus:outline-offset-0 focus:outline-ink/15 disabled:opacity-50";
type Field = { label: string };
export const Input = ({ label, className, ...rest }: ComponentProps<"input"> & Field) => (
  <label className={cn("block text-sm font-semibold", className)}>{label}<input className={cn(box, "min-h-11 text-base")} {...rest} /></label>
);
export const Area = ({ label, className, ...rest }: ComponentProps<"textarea"> & Field) => (
  <label className={cn("block text-sm font-semibold", className)}>{label}<textarea className={cn(box, "resize-y text-base leading-normal")} {...rest} /></label>
);
export const Select = ({ label, options, className, ...rest }: ComponentProps<"select"> & Field & { options: readonly string[] }) => (
  <label className={cn("block text-sm font-semibold", className)}>{label}<select className={cn(box, "min-h-11 text-base")} {...rest}>{options.map((o) => <option key={o}>{o}</option>)}</select></label>
);
export const TextButton = ({ className, ...rest }: ComponentProps<"button">) => (
  <button type="button" className={cn("min-h-11 px-2 font-semibold underline decoration-line underline-offset-4 hover:decoration-current disabled:opacity-35", className)} {...rest} />
);
export const TextLink = ({ className, ...rest }: ComponentProps<typeof Link>) => <Link className={cn("inline-flex min-h-11 items-center font-semibold underline underline-offset-4", className)} {...rest} />;
export const Chip = ({ on, ...rest }: ComponentProps<"button"> & { on: boolean }) => (
  <button type="button" aria-pressed={on} className="min-h-11 rounded-[10px] px-3.5 font-semibold text-soft transition-colors hover:bg-card hover:text-ink aria-pressed:bg-ink aria-pressed:text-page" {...rest} />
);

/** The look of a link that switches views or filters. Mark the open one with aria-current. */
export const tab = "inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3.5 font-semibold text-soft transition-colors hover:bg-card hover:text-ink aria-[current]:bg-ink aria-[current]:text-page";

const looks = {
  dark: "bg-ink text-page hover:opacity-85",
  red: "bg-red text-plum hover:bg-[#ff6e6e]",
  quiet: "border border-line bg-field text-ink hover:border-soft",
  line: "border border-line bg-field text-ink hover:border-soft",
  light: "border border-line bg-field text-ink hover:border-soft",
  onDark: "bg-red text-plum hover:bg-[#ff6e6e]",
};
type Look = { look?: keyof typeof looks; icon?: IconName; iconAfter?: IconName; small?: boolean };
const button = ({ look = "dark", small }: Look, className?: string) =>
  cn("inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] py-2 leading-tight font-semibold no-underline transition motion-safe:active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40", small ? "px-3 text-sm" : "px-4", looks[look], className);

export const Button = ({ look, icon, iconAfter, small, className, children, type = "button", ...rest }: ComponentProps<"button"> & Look) => (
  <button type={type} className={button({ look, small }, className)} {...rest}>{icon && <Icon name={icon} />}{children}{iconAfter && <Icon name={iconAfter} />}</button>
);
export const ButtonLink = ({ look, icon, iconAfter, small, className, children, ...rest }: ComponentProps<"a"> & Look) => (
  <a className={button({ look, small }, className)} {...rest}>{icon && <Icon name={icon} />}{children}{iconAfter && <Icon name={iconAfter} />}</a>
);

/** The top of a studio page: its name on the left, what you can do there always on the right. */
export const PageHead = ({ title, note, children }: { title: string; note?: string; children?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
    <div><h1 className="text-[38px] wrap-anywhere">{title}</h1>{note && <p className="mt-1 text-soft">{note}</p>}</div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
);
export const Card = ({ title, className, children }: { title?: string; className?: string; children: ReactNode }) => (
  <section className={cn("rounded-[14px] border border-line bg-field p-5", className)}>{title && <h2 className="mb-3 text-2xl">{title}</h2>}{children}</section>
);
export const Empty = ({ children }: { children: ReactNode }) => <div className="rounded-[14px] bg-card px-6 py-12 text-soft">{children}</div>;

const tones = {
  plain: "bg-card text-ink [--dot:var(--soft)]",
  good: "bg-[light-dark(#e3f3e7,#173322)] text-[light-dark(#14532d,#b7ebc6)] [--dot:light-dark(#2f9e58,#5fd38a)]",
  warn: "bg-[light-dark(#fcf0d6,#3a2c10)] text-[light-dark(#6b4300,#ffdc9a)] [--dot:light-dark(#d98a00,#ffc04d)]",
  bad: "bg-[light-dark(#fbe3de,#421a13)] text-error [--dot:light-dark(#d2341b,#ff7a62)]",
};
export const Badge = ({ tone = "plain", children }: { tone?: keyof typeof tones; children: ReactNode }) => (
  <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm font-semibold transition-colors duration-300 before:size-1.5 before:flex-none before:rounded-full before:bg-(--dot) before:transition-colors before:duration-300", tones[tone])}>{children}</span>
);

/** A table that scrolls sideways on a phone instead of breaking the page. */
export const Table = ({ label, head, children }: { label: string; head: string[]; children: ReactNode }) => (
  <div className="overflow-x-auto rounded-[14px] border border-line bg-field" role="region" aria-label={label} tabIndex={0}>
    <table className="w-full border-collapse text-left [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-card [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2.5">
      <thead className="bg-card text-sm text-soft"><tr>{head.map((name) => <th key={name} scope="col" className="font-semibold whitespace-nowrap">{name}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);
export const Problem = ({ children, ...rest }: ComponentProps<"p">) => <p role="alert" className="font-semibold text-error empty:hidden" {...rest}>{children}</p>;
