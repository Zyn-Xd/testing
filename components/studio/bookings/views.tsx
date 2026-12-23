import Link from "next/link";
import { tab } from "../ui";

const views = [["", "List"], ["/board", "Board"], ["/calendar", "Calendar"], ["/free", "Who’s free"]] as const;

/** Switches between the ways of looking at bookings. */
export const Views = ({ base, now }: { base: string; now: (typeof views)[number][1] }) => (
  <nav aria-label="Ways to see bookings" className="mb-6 flex flex-wrap gap-2">
    {views.map(([path, name]) => (
      <Link key={name} href={base + path} aria-current={name === now ? "page" : undefined} className={tab}>{name}</Link>
    ))}
  </nav>
);
