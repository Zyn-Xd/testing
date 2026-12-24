export const appointmentKinds = ["go-see", "fitting", "meeting", "other"] as const;
export type AppointmentKind = (typeof appointmentKinds)[number];
export const kindNames: Record<AppointmentKind, string> = { "go-see": "Go-see", fitting: "Fitting", meeting: "Meeting", other: "Appointment" };
export const results = ["", "went", "missed", "cancelled"] as const;
export type Result = (typeof results)[number];
export const resultNames: Record<Result, string> = { "": "Not noted yet", went: "They went", missed: "They missed it", cancelled: "Cancelled" };

export type Timed = { id: string; model_id: string; day: string; starts: string; ends: string; result: Result };
/** Days a model is taken, with what by. */
export type Taken = { model_id: string; from_on: string; until: string; what: string };

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
/** Without an end, half an hour is assumed. */
const endOf = ({ starts, ends }: Pick<Timed, "starts" | "ends">) => (ends ? minutes(ends) : minutes(starts) + 30);

/** What gets in the way of an appointment: another at the same time, or a day that is already taken. It's a warning, because people do fit a go-see around a job. */
export function clashes(item: Timed, all: Timed[], taken: Taken[]) {
  if (item.result) return [];
  const others = all.filter((other) => other.id !== item.id && other.model_id === item.model_id && other.day === item.day && other.result !== "cancelled" && minutes(other.starts) < endOf(item) && endOf(other) > minutes(item.starts));
  return [...others.map((other) => `Another appointment at ${other.starts}`), ...taken.filter((t) => t.model_id === item.model_id && t.from_on <= item.day && t.until >= item.day).map((t) => t.what)];
}
