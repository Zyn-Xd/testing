import type { Apartment } from "@/lib/platform/apartments/apartments";
import type { Stay } from "@/lib/platform/apartments/nights";
import { Area, Input } from "../ui";

const pounds = (pence = 0) => (pence / 100).toFixed(2);
export const PlaceFields = ({ place }: { place?: Apartment }) => (
  <>
    <Input label="Name" name="name" required maxLength={120} defaultValue={place?.name} placeholder="Such as: Canal Street, second floor" />
    <Input label="Beds" name="beds" type="number" min={1} max={50} required defaultValue={place?.beds ?? 1} />
    <Area label="Address (optional)" name="address" rows={2} maxLength={500} defaultValue={place?.address} />
    <Input label="Usual price for a night (0 if it’s free)" name="night_price" inputMode="decimal" required defaultValue={pounds(place?.night_price)} />
    <Area label="How to get in (models staying there see this)" name="arriving" rows={3} maxLength={1000} defaultValue={place?.arriving} />
    <Area label="Private notes (optional)" name="notes" rows={3} maxLength={2000} defaultValue={place?.notes} />
  </>
);
export const StayFields = ({ stay, price, today }: { stay?: Stay; price?: number; today: string }) => (
  <>
    <Input label="First night" name="from_on" type="date" required defaultValue={stay?.from_on ?? today} />
    <Input label="Leaves on" name="until" type="date" required defaultValue={stay?.until} />
    <Input label="Price for a night" name="night_price" inputMode="decimal" required defaultValue={pounds(stay?.night_price ?? price)} />
    <Input label="Told them the price on (empty if not yet)" name="told_on" type="date" max={today} defaultValue={stay?.told_on ?? ""} />
  </>
);
