import { Badge } from "@/components/studio/ui";
import { shortDay, todayIn } from "@/lib/platform/bookings/days";
import { type Reach, type ReachState, reachNames, reachOf } from "@/lib/platform/training/rules";

const tones = { finished: "good", changed: "plain", late: "warn", started: "plain", new: "plain" } as const satisfies Record<ReachState, string>;
export const ReachBadge = ({ reach, today }: { reach: Reach; today: string }) => {
  const state = reachOf(reach, today);
  return <Badge tone={tones[state]}>{reachNames[state]}</Badge>;
};
/** How far, and by when, in words. */
export const readText = ({ read, lessons, finish_by, finished_at }: Reach, timezone: string) =>
  `${read} of ${lessons} ${lessons === 1 ? "lesson" : "lessons"} read${finished_at !== null ? `, finished ${shortDay(todayIn(timezone, new Date(finished_at)))}` : finish_by ? `, finish by ${shortDay(finish_by)}` : ""}`;
