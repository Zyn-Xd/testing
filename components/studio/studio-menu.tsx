"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { Module } from "@/lib/platform/modules";
import { MenuIcon } from "./menu-icon";
import { SearchButton, StudioSearch } from "./search";
import { useSend } from "./use-send";

type LinkTo = Pick<Module, "path" | "name" | "group" | "icon"> & { count?: number };
type Props = { name: string; handle: string; person: string; links: LinkTo[] };
const row = "flex min-h-11 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-left font-semibold text-soft transition-colors hover:bg-ink/6 hover:text-ink lg:min-h-9";

/** How many are new. Read out as words, since a bare number says little. */
const Count = ({ n }: { n: number }) => <span className="ml-auto rounded-full bg-ink px-2 text-sm text-page"><span aria-hidden>{n > 99 ? "99+" : n}</span><span className="sr-only">{`, ${n} new`}</span></span>;

/** Down the side on a computer, behind a Menu button on a phone. */
export function StudioMenu(props: Props) {
  const path = usePathname();
  const phone = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (phone.current) phone.current.open = false;
  }, [path]);
  return (
    <>
      <StudioSearch handle={props.handle} places={props.links} />
      <details ref={phone} className="group border-b border-line bg-side lg:hidden print:hidden">
        <summary className="flex min-h-14 list-none items-center justify-between gap-4 px-5 font-semibold [&::-webkit-details-marker]:hidden"><span className="truncate font-display text-2xl font-extrabold">{props.name}</span><span className="group-open:hidden">Menu</span><span className="hidden group-open:inline">Close</span></summary>
        <div className="px-3 pb-4"><SearchButton /><Links {...props} path={path} /></div>
      </details>
      <aside className="sticky top-0 hidden h-svh flex-col overflow-y-auto border-r border-line bg-side px-3 py-4 lg:flex print:hidden">
        <Link href="/studio" title="All workspaces" className="mb-4 rounded-[10px] px-2.5 py-1.5 font-display text-2xl leading-none font-extrabold wrap-anywhere hover:bg-ink/6">{props.name}</Link>
        <SearchButton />
        <Links {...props} path={path} />
      </aside>
    </>
  );
}

function Links({ handle, person, links, path }: Props & { path: string }) {
  const { send } = useSend();
  const base = `/studio/${handle}`;
  const isOpen = (part: string) => (part ? path === `${base}/${part}` || path.startsWith(`${base}/${part}/`) : path === base);
  const groups = [...new Set(links.map((link) => link.group))];
  return (
    <div className="flex grow flex-col">
      <nav aria-label="Studio" className="grid gap-4">
        {groups.map((group) => (
          <div key={group}>
            {group && <p className="px-2.5 pb-1 text-sm text-soft">{group}</p>}
            <ul>
              {links.filter((link) => link.group === group).map((link) => (
                <li key={link.path}><Link href={link.path ? `${base}/${link.path}` : base} aria-current={isOpen(link.path) ? "page" : undefined} className={`${row} aria-[current]:bg-field aria-[current]:text-ink aria-[current]:shadow-[0_1px_2px_#0002]`}><MenuIcon name={link.icon} />{link.name}{Boolean(link.count) && <Count n={link.count!} />}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mt-auto pt-6">
        <Link href="/account" className={row}>{person}</Link>
        <Link href="/studio" className={row}>All workspaces</Link>
        <button type="button" className={row} onClick={async () => { if (await send("POST", "leave", {}, false)) location.assign("/enter"); }}>Sign out</button>
      </div>
    </div>
  );
}
