import Link from "next/link";
import type { ComponentProps } from "react";

/** A menu whose choices show one thing and send another, such as a person's name and id. */
export const Pick = ({ label, options, ...rest }: ComponentProps<"select"> & { label: string; options: readonly (readonly [value: string, label: string])[] }) => (
  <label className="block font-semibold">
    {label}
    <select className="mt-1.5 block min-h-12 w-full rounded-[14px] border-2 border-line bg-page px-3.5 py-2 font-normal focus:border-ink focus:outline-none" {...rest}>
      {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>
  </label>
);

export const TextLink = ({ className = "", ...rest }: ComponentProps<typeof Link>) => <Link className={`inline-flex min-h-11 items-center font-semibold underline underline-offset-4 ${className}`} {...rest} />;

/** Links to the pages either side. `query` is everything else in the address, so filters stay as they were. */
export function Pager({ path, query, name = "page", page, total, size }: { path: string; query: Record<string, string>; name?: string; page: number; total: number; size: number }) {
  const last = Math.max(1, Math.ceil(total / size));
  if (last === 1 && page === 1) return null;
  const to = (n: number) => `${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(query).filter(([, value]) => value)), [name]: String(n) })}`;
  return (
    <nav aria-label="Pages" className="mt-5 flex flex-wrap items-center gap-x-5">
      {page > 1 && <TextLink href={to(Math.min(page - 1, last))}>Previous</TextLink>}
      <span>Page {page} of {last}</span>
      {page < last && <TextLink href={to(page + 1)}>Next</TextLink>}
    </nav>
  );
}

/** Names and values. Empty ones are left out. */
export const Facts = ({ rows }: { rows: [string, React.ReactNode][] }) => (
  <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
    {rows.filter(([, value]) => value !== "" && value !== null && value !== undefined).map(([name, value]) => (
      <div key={name}><dt className="text-[15px] text-soft">{name}</dt><dd className="font-semibold whitespace-pre-wrap [overflow-wrap:anywhere]">{value}</dd></div>
    ))}
  </dl>
);
