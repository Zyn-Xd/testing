import type { Metadata } from "next";
import { PrintStyle } from "@/components/studio/money/print";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, Empty } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { castingDetail } from "@/lib/platform/castings/castings";
import { found } from "@/lib/platform/castings/pages";
import { timeText } from "@/lib/platform/castings/rules";
import { runningOrder } from "@/lib/platform/castings/times";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Running order" };

/** Who comes when, one list for each day and room, to print and leave at the door. It has no scores or notes on it. */
export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle);
  const { casting, slots, people, roles } = await found(castingDetail(org.id, id));
  const roleOf = new Map(people.map((person) => [person.id, roles.find((role) => role.id === person.role_id)?.name ?? ""]));
  return (
    <>
      <PrintStyle />
      <div className="mb-6 flex flex-wrap gap-2.5">{slots.length > 0 && <PrintButton />}<ButtonLink look="quiet" href={`/studio/${org.handle}/castings/${casting.id}`}>Back to the casting</ButtonLink></div>
      {slots.length ? (
        <div id="paper" className="rounded-[14px] border border-line bg-field p-6 sm:p-10">
          <p className="font-semibold text-soft">{org.name} running order</p>
          <h1 className="mt-2 text-[42px] wrap-anywhere">{casting.title}</h1>
          {runningOrder(slots).map(({ day, places }) => (
            <section key={day} className="mt-7 border-t border-line pt-5">
              <h2 className="text-3xl">{dayName(day)}</h2>
              {places.map(({ place, slots }) => (
                <table key={place} className="mt-4 w-full border-collapse text-left [&_td]:py-2 [&_td]:pr-4 [&_th]:py-1.5 [&_th]:pr-4">
                  <caption className="text-left text-xl font-semibold">{place || casting.location || "No place set"}</caption>
                  <thead className="text-sm text-soft"><tr><th scope="col" className="w-36">Time</th><th scope="col">Model</th><th scope="col">Role</th></tr></thead>
                  <tbody>{slots.map((slot) => <tr key={slot.id} className="border-t border-line"><td className="whitespace-nowrap tabular-nums">{timeText(slot.starts)} to {timeText(slot.ends)}</td><td className="font-semibold wrap-anywhere">{slot.person_name ?? <span className="font-normal text-soft">Free</span>}</td><td className="wrap-anywhere">{slot.person_id && roleOf.get(slot.person_id)}</td></tr>)}</tbody>
                </table>
              ))}
            </section>
          ))}
        </div>
      ) : <Empty>This casting has no appointments yet. Add some on its page, then come back to print them.</Empty>}
    </>
  );
}
