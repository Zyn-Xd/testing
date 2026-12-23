"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { tab } from "../ui";

export function TeamTabs({ base, tabs }: { base: string; tabs: { path: string; name: string; unread?: number }[] }) {
  const now = usePathname();
  return (
    <nav aria-label="Team" className="mb-8 flex flex-wrap gap-2">
      {tabs.map(({ path, name, unread = 0 }) => {
        const href = path ? `${base}/${path}` : base;
        return (
          <Link key={path} href={href} aria-current={now === href ? "page" : undefined} className={tab}>
            {name}
            {unread > 0 && <span className="rounded-full bg-red px-2 text-[15px] text-plum">{unread}<span className="sr-only"> unread</span></span>}
          </Link>
        );
      })}
    </nav>
  );
}
