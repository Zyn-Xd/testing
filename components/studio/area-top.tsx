"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { tab } from "./ui";
import { useSend } from "./use-send";

/** The top of every page in a model's or a client's own area. The tabs scroll sideways on a phone. */
export function AreaTop({ base, name, org, several, places }: { base: string; name: string; org: string; several: boolean; places: { path: string; name: string; count?: number }[] }) {
  const path = usePathname();
  const { send } = useSend();
  const tabs = useRef<HTMLElement>(null);
  // On a phone the open tab can be past the edge. Only the row of tabs moves, never the page.
  useEffect(() => {
    const row = tabs.current;
    const open = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && open) row.scrollLeft = open.offsetLeft - row.offsetLeft - (row.clientWidth - open.offsetWidth) / 2;
  }, [path]);
  const small = "inline-flex min-h-11 items-center font-semibold text-soft hover:text-ink";
  return (
    <header className="border-b border-line bg-side print:hidden">
      <div className="mx-auto max-w-[920px] px-[max(4vw,18px)] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-x-5">
          <p className="wrap-anywhere"><b className="font-display text-2xl font-extrabold">{name}</b> <span className="text-soft">{org}</span></p>
          <div className="flex flex-wrap gap-x-5">
            {several && <Link href="/studio" className={small}>Switch</Link>}
            <Link href="/account" className={small}>Account</Link>
            <button type="button" className={small} onClick={async () => { if (await send("POST", "leave", {}, false)) location.assign("/enter"); }}>Sign out</button>
          </div>
        </div>
        <nav ref={tabs} aria-label="Your pages" className="-mx-2 flex gap-1 overflow-x-auto px-2 pt-1 pb-3">
          {places.map((place) => {
            const to = place.path ? `${base}/${place.path}` : base;
            const open = place.path ? path === to || path.startsWith(`${to}/`) : path === base;
            return <Link key={place.path} href={to} aria-current={open ? "page" : undefined} className={`${tab} flex-none`}>{place.name}{Boolean(place.count) && <span className="rounded-full bg-ink px-2 text-sm text-page"><span aria-hidden>{place.count}</span><span className="sr-only">{`, ${place.count} new`}</span></span>}</Link>;
          })}
        </nav>
      </div>
    </header>
  );
}
