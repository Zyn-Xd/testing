import type { Appointment } from "@/lib/platform/appointments/appointments";
import { appointmentKinds, kindNames, resultNames, results } from "@/lib/platform/appointments/clashes";
import { type Named, Pick } from "../pick";
import { Area, Input } from "../ui";

export const AppointmentFields = ({ item, clients, day }: { item?: Appointment; clients: Named[]; day?: string }) => (
  <>
    <Pick label="Kind" name="kind" defaultValue={item?.kind} options={appointmentKinds.map((kind) => [kind, kindNames[kind]] as const)} />
    <Pick label="Client (optional)" name="client_id" defaultValue={item?.client_id ?? ""} empty="None" options={clients} />
    <Input label="Day" name="day" type="date" required defaultValue={item?.day ?? day} />
    <div className="grid grid-cols-2 gap-4"><Input label="From" name="starts" type="time" required defaultValue={item?.starts} /><Input label="To (optional)" name="ends" type="time" defaultValue={item?.ends} /></div>
    <Input label="Place" name="place" maxLength={300} defaultValue={item?.place} />
    <Input label="Who to ask for" name="meet" maxLength={120} defaultValue={item?.meet} />
    <Area label="What they should know (they see this)" name="for_model" rows={2} maxLength={1000} defaultValue={item?.for_model} className="sm:col-span-2" />
    {item && <><Pick label="How it went" name="result" defaultValue={item.result} options={results.map((result) => [result, resultNames[result]] as const)} /><Input label="What the client said (they don’t see this)" name="feedback" maxLength={1000} defaultValue={item.feedback} /></>}
  </>
);
