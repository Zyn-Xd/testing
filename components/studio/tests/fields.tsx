import type { ModelRow } from "@/lib/platform/types";
import { type Creative, craftNames, crafts, type Shoot, shootNames, shootStates } from "@/lib/platform/tests/words";
import { Pick } from "../pick";
import { Ticks } from "../ticks";
import { Area, Input } from "../ui";

export function ShootFields({ shoot, models, people }: { shoot?: Shoot; models: ModelRow[]; people: Creative[] }) {
  const chosen = new Set(shoot?.models.map(({ id }) => id));
  return (
    <>
      <Input label="Name" name="title" required maxLength={160} defaultValue={shoot?.title} placeholder="Such as: natural light portraits" />
      {shoot && <Pick label="Where it stands" name="status" defaultValue={shoot.status} options={shootStates.map((state) => [state, shootNames[state]] as const)} />}
      <Input label="Day" name="day" type="date" required defaultValue={shoot?.day} />
      <Input label="Time" name="call_time" type="time" defaultValue={shoot?.call_time} />
      <Input label="Place" name="place" maxLength={300} defaultValue={shoot?.place} />
      <Input label="Who goes with anyone under 18" name="chaperone" maxLength={200} defaultValue={shoot?.chaperone} />
      <Ticks legend="Models" name="models" on={[...chosen]} none="Add a model under Models first." options={models.filter(({ id, status }) => status !== "archived" || chosen.has(id)).map(({ id, name }) => ({ value: id, name }))} />
      <Ticks legend="Who’s working on it" name="people" on={shoot?.people.map(({ id }) => id)} none="Add photographers and others under People first." options={people.map(({ id, name, craft }) => ({ value: id, name: `${name}, ${craftNames[craft].toLowerCase()}` }))} />
      <Area label="How the pictures can be used (models see this)" name="use_agreed" rows={3} maxLength={500} defaultValue={shoot?.use_agreed} placeholder="Such as: the model’s portfolio and the photographer’s own website, not for sale" />
      <Area label="What the models should know (models see this)" name="for_models" rows={3} maxLength={2000} defaultValue={shoot?.for_models} />
      <Input label="Pictures due by" name="pictures_due" type="date" defaultValue={shoot?.pictures_due ?? ""} />
      {shoot && <Input label="Pictures came on" name="pictures_in" type="date" defaultValue={shoot.pictures_in ?? ""} />}
      <Area label="Private notes" name="notes" rows={2} maxLength={2000} defaultValue={shoot?.notes} className="sm:col-span-2" />
    </>
  );
}
export const CreativeFields = ({ person }: { person?: Creative }) => (
  <>
    <Input label="Name" name="name" required maxLength={120} defaultValue={person?.name} />
    <Pick label="What they do" name="craft" defaultValue={person?.craft} options={crafts.map((craft) => [craft, craftNames[craft]] as const)} />
    <Input label="Email" name="email" type="email" maxLength={200} defaultValue={person?.email} />
    <Input label="Phone" name="phone" type="tel" maxLength={40} defaultValue={person?.phone} />
    <Input label="Website" name="link" type="url" maxLength={300} defaultValue={person?.link} placeholder="https://" />
    <Input label="City" name="city" maxLength={80} defaultValue={person?.city} />
    <Area label="Notes (only people who can change records see these)" name="notes" rows={2} maxLength={2000} defaultValue={person?.notes} className="sm:col-span-2" />
  </>
);
