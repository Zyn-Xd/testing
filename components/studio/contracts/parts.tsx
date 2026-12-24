import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Badge } from "@/components/studio/ui";
import { cn } from "@/lib/cn";
import { starterNote } from "@/lib/platform/contracts/starters";
import { type Status, statusNames } from "@/lib/platform/contracts/types";
import { tab } from "../ui";

const tones: Record<Status, ComponentProps<typeof Badge>["tone"]> = { draft: "plain", sent: "warn", completed: "good", declined: "bad", cancelled: "plain" };
export const StatusBadge = ({ status, late = false }: { status: Status; late?: boolean }) => (status === "sent" && late ? <Badge tone="bad">Ran out of time</Badge> : <Badge tone={tones[status]}>{statusNames[status]}</Badge>);

export const Note = ({ children }: { children: ReactNode }) => <p className="max-w-none rounded-[20px] bg-[light-dark(#fdeccb,#46330f)] px-5 py-3.5 text-[light-dark(#6b4300,#ffdc9a)]">{children}</p>;
export const StarterNote = () => <Note>{starterNote}</Note>;

/** A menu whose choices show a name but send an id. */
export const Tick = ({ children, ...rest }: ComponentProps<"input"> & { children: ReactNode }) => (
  <label className="flex min-h-11 items-start gap-3 py-2"><input type="checkbox" className="mt-0.5 size-6 flex-none accent-red" {...rest} /><span>{children}</span></label>
);

export const SubMenu = ({ base, open }: { base: string; open: "" | "templates" | "ending" }) => (
  <nav aria-label="Contracts" className="mb-7 flex flex-wrap gap-x-6">
    {([["", "All contracts"], ["templates", "Templates"], ["ending", "Ending soon"]] as const).map(([path, name]) => (
      <Link key={path} href={path ? `${base}/${path}` : base} aria-current={open === path ? "page" : undefined} className={tab}>{name}</Link>
    ))}
  </nav>
);
