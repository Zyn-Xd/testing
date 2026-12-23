import { shortDay } from "../bookings/days";
import { writeCsv } from "../clients/csv";
import { castingDetail } from "./castings";
import { average, stageNames, timeText } from "./rules";

const said = { yes: "Yes", no: "No" };

/** Everyone put forward, by role. Notes stay in the studio, because they can be about someone who will be shown the file. */
export async function castingCsv(orgId: string, id: string) {
  const { roles, people, slots } = await castingDetail(orgId, id);
  const slotOf = new Map(slots.map((slot) => [slot.person_id, slot]));
  return writeCsv([
    ["Role", "Model", "Where they are", "Their answer", "What they said", "Team’s average score", "Appointment", "Time", "Place"],
    ...roles.flatMap((role) => people.filter((person) => person.role_id === role.id).map((person) => {
      const slot = slotOf.get(person.id);
      return [role.name, person.name, stageNames[person.stage], person.answer ? said[person.answer] : person.invited_at ? "Not answered" : "", person.reply ?? "", average(person.scores) ?? "", slot ? shortDay(slot.day) : "", slot ? timeText(slot.starts) : "", slot?.place ?? ""];
    })),
  ]);
}
