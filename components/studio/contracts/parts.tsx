import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Badge } from "@/components/studio/ui";
import { cn } from "@/lib/cn";
import { starterNote } from "@/lib/platform/contracts/starters";
import type { Status } from "@/lib/platform/contracts/types";
import { tab } from "../ui";

const names: Record<Status, [string, ComponentProps<typeof Badge>["tone"]]> = { draft: ["Draft", "plain"], sent: ["Waiting for signatures", "warn"], completed: ["Signed by everyone", "good"], declined: ["Declined", "bad"], cancelled: ["Cancelled", "plain"] };
export const StatusBadge = ({ status, late = false }: { status: Status; late?: boolean }) => (status === "sent" && late ? <Badge tone="bad">Ran out of time</Badge> : <Badge tone={names[status][1]}>{names[status][0]}</Badge>);

export const TextLink = ({ className, ...rest }: ComponentProps<typeof Link>) => <Link className={cn("inline-flex min-h-11 items-center font-semibold underline underline-offset-4", className)} {...rest} />;
export const Note = ({ children }: { children: ReactNode }) => <p className="max-w-none rounded-[20px] bg-[light-dark(#fdeccb,#46330f)] px-5 py-3.5 text-[light-dark(#6b4300,#ffdc9a)]">{children}</p>;
export const StarterNote = () => <Note>{starterNote}</Note>;

/** A menu whose choices show a name but send an id. */
export const Pick = ({ label, options, ...rest }: ComponentProps<"select"> & { label: string; options: { id: string; name: string }[] }) => (
  <label className="block font-semibold">{label}<select className="mt-1.5 block min-h-12 w-full rounded-[14px] border-2 border-line bg-page px-3.5 py-2 font-normal focus:border-ink focus:outline-none" {...rest}>{options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
);
export const Tick = ({ children, ...rest }: ComponentProps<"input"> & { children: ReactNode }) => (
  <label className="flex min-h-11 items-start gap-3 py-2"><input type="checkbox" className="mt-0.5 size-6 flex-none accent-red" {...rest} /><span>{children}</span></label>
);

/** Earlier and later pages of a list. Keeps the search and filters in the address. */
export function Pages({ path, query, page, more, name = "page" }: { path: string; query: Record<string, string>; page: number; more: boolean; name?: string }) {
  if (page === 1 && !more) return null;
  const to = (n: number) => `${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(query).filter(([, value]) => value)), [name]: String(n) })}`;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center gap-5">
      {page > 1 && <TextLink href={to(page - 1)}>Previous</TextLink>}
      <span className="text-soft">Page {page}</span>
      {more && <TextLink href={to(page + 1)}>Next</TextLink>}
    </nav>
  );
}

export const SubMenu = ({ base, open }: { base: string; open: "" | "templates" | "ending" }) => (
  <nav aria-label="Contracts" className="mb-7 flex flex-wrap gap-x-6">
    {([["", "All contracts"], ["templates", "Templates"], ["ending", "Ending soon"]] as const).map(([path, name]) => (
      <Link key={path} href={path ? `${base}/${path}` : base} aria-current={open === path ? "page" : undefined} className={tab}>{name}</Link>
    ))}
  </nav>
);
