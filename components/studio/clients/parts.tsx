import Link from "next/link";
import type { ComponentProps } from "react";

/** Names and values. Empty ones are left out. */
export const Facts = ({ rows }: { rows: [string, React.ReactNode][] }) => (
  <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
    {rows.filter(([, value]) => value !== "" && value !== null && value !== undefined).map(([name, value]) => (
      <div key={name}><dt className="text-[15px] text-soft">{name}</dt><dd className="font-semibold whitespace-pre-wrap [overflow-wrap:anywhere]">{value}</dd></div>
    ))}
  </dl>
);
