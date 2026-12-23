"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { tab } from "../ui";

export function SiteTabs({ handle, open }: { handle: string; open: number }) {
  const path = usePathname();
  const base = `/studio/${handle}/site`;
  const tabs = [["", "Pages"], ["/news", "News"], ["/look", "Look and details"], ["/photos", "Photos"], ["/models", "Models"], ["/messages", open ? `Messages (${open})` : "Messages"], ["/visits", "Visits"], ["/versions", "Versions"]];
  const isOpen = (part: string) => (part ? path === base + part || path.startsWith(`${base}${part}/`) : path === base || path.startsWith(`${base}/pages/`));
  return (
    <nav aria-label="Website" className="mb-8">
      <ul className="flex flex-wrap gap-x-6">
        {tabs.map(([part, name]) => <li key={part}><Link href={base + part} aria-current={isOpen(part) ? "page" : undefined} className={tab}>{name}</Link></li>)}
      </ul>
    </nav>
  );
}
