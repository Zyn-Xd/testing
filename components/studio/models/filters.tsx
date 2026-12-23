import { type Filters, sorts } from "@/lib/platform/models/read";
import { sizes } from "@/lib/platform/models/rules";
import { Pick } from "../bookings/pick";
import { Button, Input, Select } from "../ui";

/** A plain form, so every search has its own address and works before the page's scripts load. */
export function RosterFilters({ action, filters, tags, skills, branches }: { action: string; filters: Filters | null; tags: string[]; skills: string[]; branches: { value: string; name: string }[] }) {
  const range = (key: string) => filters?.ranges.find((r) => r.key === key);
  const more = Boolean(filters && (filters.ranges.length || filters.skill || filters.from));
  return (
    <form action={action} className="mb-6 rounded-[28px] bg-card p-6">
      <input type="hidden" name="status" value={filters?.status ?? "current"} />
      <div className="flex flex-wrap items-end gap-4">
        <Input label="Search by name or city" name="search" type="search" maxLength={100} defaultValue={filters?.search} className="flex-[2_1_220px]" />
        <div className="flex-[1_1_160px]"><Select label="Tag" name="tag" options={["", ...tags]} defaultValue={filters?.tag} /></div>
        {branches.length > 1 && <div className="flex-[1_1_160px]"><Pick label="Branch" name="branch" empty="Any" options={branches} defaultValue={filters?.branch} /></div>}
        <div className="flex-[1_1_160px]"><Pick label="Order" name="sort" options={Object.entries(sorts).map(([value, name]) => ({ value, name }))} defaultValue={filters?.sort} /></div>
        <Button type="submit">Search</Button>
      </div>
      <details open={more} className="mt-3">
        <summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Skills, dates and measurements</summary>
        <div className="grid gap-5 pt-3">
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Skill" name="skill" options={["", ...skills]} defaultValue={filters?.skill} />
            <Input label="Free from" name="from" type="date" defaultValue={filters?.from ?? ""} />
            <Input label="Free until" name="to" type="date" defaultValue={filters?.to ?? ""} />
          </div>
          <p className="text-soft">Free means no unavailable dates and no confirmed booking on those days.</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sizes.map(({ key, name, max }) => (
              <fieldset key={key} className="grid grid-cols-2 gap-x-3">
                <legend className="mb-1 font-semibold">{name}{key !== "shoe" && " in cm"}</legend>
                <Input label="From" name={`${key}Min`} type="number" min={0} max={max} step={0.5} defaultValue={range(key)?.min ?? ""} />
                <Input label="To" name={`${key}Max`} type="number" min={0} max={max} step={0.5} defaultValue={range(key)?.max ?? ""} />
              </fieldset>
            ))}
          </div>
          <Button type="submit" className="justify-self-start">Search</Button>
        </div>
      </details>
    </form>
  );
}
