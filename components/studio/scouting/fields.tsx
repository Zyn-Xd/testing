import type { Scouted } from "@/lib/platform/scouting/stages";
import { Area, Input } from "../ui";

export const ScoutedFields = ({ person, finder }: { person?: Scouted; finder?: string }) => (
  <>
    <Input label="Name" name="name" required maxLength={120} defaultValue={person?.name} />
    <Input label="Date of birth (if you know it)" name="born_on" type="date" min="1900-01-01" defaultValue={person?.born_on ?? ""} />
    <Input label="Where you saw them" name="found_at" maxLength={200} defaultValue={person?.found_at} placeholder="Such as: a street, a festival or online" />
    <Input label="Who saw them" name="found_by" maxLength={120} defaultValue={person?.found_by ?? finder} />
    <Input label="Email" name="email" type="email" maxLength={200} defaultValue={person?.email} />
    <Input label="Phone" name="phone" type="tel" maxLength={40} defaultValue={person?.phone} />
    <Input label="Social account" name="social" maxLength={200} defaultValue={person?.social} />
    <Input label="City" name="city" maxLength={80} defaultValue={person?.city} />
    <Input label="Parent or guardian (under 18)" name="guardian_name" maxLength={120} defaultValue={person?.guardian_name} />
    <Input label="Their email or phone" name="guardian_contact" maxLength={200} defaultValue={person?.guardian_contact} />
    <Input label="Next step" name="next_what" maxLength={200} defaultValue={person?.next_what} placeholder="Such as: call back about a meeting" />
    <Input label="By" name="next_on" type="date" defaultValue={person?.next_on ?? ""} />
    <Area label="Notes" name="notes" rows={4} maxLength={4000} defaultValue={person?.notes} className="sm:col-span-2" />
  </>
);
