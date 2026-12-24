"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { tab } from "../ui";

const tabs = [["", "Overview"], ["invoices", "Invoices"], ["quotes", "Quotes"], ["expenses", "Expenses"], ["claims", "Models’ costs"], ["models", "Models"], ["runs", "Pay runs"], ["mothers", "Mother agencies"], ["rates", "Rates"], ["settings", "Settings"]];

export function MoneyTabs({ base }: { base: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Money" className="mb-7 flex flex-wrap gap-1 print:hidden">
      {tabs.map(([part, name]) => {
        const href = part ? `${base}/${part}` : base;
        const here = part ? path.startsWith(href) : path === base;
        return <Link key={part} href={href} aria-current={here ? "page" : undefined} className={tab}>{name}</Link>;
      })}
    </nav>
  );
}
