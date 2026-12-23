import type { Metadata } from "next";
import Link from "next/link";
import { Pick } from "@/components/studio/bookings/pick";
import { Views } from "@/components/studio/bookings/views";
import { Face } from "@/components/studio/face";
import { Button, Empty, Input, PageHead, tab } from "@/components/studio/ui";
import { cn } from "@/lib/cn";
import { dayName, isDay } from "@/lib/format";
import { addDays, datesText, todayIn } from "@/lib/platform/bookings/days";
import { listBranches } from "@/lib/platform/branches";
import { rosterBetween, rosterTags } from "@/lib/platform/bookings/free";
import { type Cell, cellNames, type CellState, MOST_DAYS, roster, stretch } from "@/lib/platform/bookings/roster";
import { facesOf } from "@/lib/platform/models/faces";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Who’s free" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

const looks: Record<CellState, string> = {
  booked: "bg-rose text-plum",
  away: "bg-ink text-page",
  option: "border border-dashed border-soft bg-field",
  travel: "bg-card text-soft",
  free: "",
};
const letters: Record<CellState, string> = { booked: "B", away: "A", option: "O", travel: "T", free: "" };
const usable = (value: unknown): value is string => isDay(value) && value > "1970-02" && value < "9990";

export default async function Page({ params, searchParams }: Props) {
  const { org } = await pageMember((await params).org);
  const asked = await searchParams;
  const from = usable(asked.from) ? asked.from : todayIn(org.timezone);
  const days = stretch(from, usable(asked.to) ? asked.to : null);
  const last = days[days.length - 1];
  const open = asked.open === "1";
  const tags = await rosterTags(org.id);
  const tag = tags.find((name) => name === asked.tag) ?? "";
  const branches = await listBranches(org.id);
  const branch = branches.find(({ id }) => id === asked.branch)?.id ?? "";
  const { models, jobs, dates } = await rosterBetween(org.id, from, last, tag, branch);
  const rows = roster(models, days, jobs, dates, open);
  const faces = await facesOf(org, rows.map((row) => row.id));
  const base = `/studio/${org.handle}`;
  const step = (by: number) => `${base}/bookings/free?${new URLSearchParams({ from: addDays(from, by), to: addDays(last, by), ...(tag && { tag }), ...(branch && { branch }), ...(open && { open: "1" }) })}`;
  return (
    <>
      <PageHead title="Bookings" />
      <Views base={`${base}/bookings`} now="Who’s free" />
      <form className="mb-5 flex flex-wrap items-end gap-3">
        <Input label="From" name="from" type="date" required defaultValue={from} />
        <Input label="To" name="to" type="date" required defaultValue={last} />
        {tags.length > 0 && <Pick label="Tag" name="tag" defaultValue={tag} empty="Everyone" options={tags.map((name) => ({ value: name, name }))} />}
        {branches.length > 0 && <Pick label="Branch" name="branch" defaultValue={branch} empty="Any" options={branches.map(({ id, name }) => ({ value: id, name }))} />}
        <label className="flex min-h-11 items-center gap-2.5 font-semibold"><input type="checkbox" name="open" value="1" defaultChecked={open} className="size-5 accent-ink" />Only people who are free for all of it</label>
        <Button type="submit" small>Show</Button>
      </form>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-3xl">{datesText(from, last)}</h2>
        <Link href={step(-days.length)} className={tab}>Earlier</Link>
        <Link href={step(days.length)} className={tab}>Later</Link>
      </div>
      <p className="mb-4 max-w-none text-soft">{open ? `${rows.length} of ${models.length} ${models.length === 1 ? "model is" : "models are"} free. ` : ""}An empty square is a free day. This shows up to {MOST_DAYS} days.</p>
      {rows.length ? <Grid rows={rows} days={days} faces={faces} base={base} /> : <Empty><p>{models.length ? "Nobody is free for all of those days. Try fewer days, or untick the box to see who is nearly free." : "There are no active models here yet."}</p></Empty>}
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">{(["booked", "away", "option", "travel"] as const).map((state) => <li key={state} className="flex items-center gap-2"><Square state={state} />{cellNames[state]}</li>)}</ul>
    </>
  );
}

const Square = ({ state }: { state: CellState }) => <span aria-hidden className={cn("grid size-8 place-items-center rounded-md text-sm font-semibold", looks[state])}>{letters[state]}</span>;

function Grid({ rows, days, faces, base }: { rows: ReturnType<typeof roster>; days: string[]; faces: Record<string, string>; base: string }) {
  return (
    <div className="relative overflow-x-auto rounded-[14px] border border-line bg-field" role="region" aria-label="Who’s free" tabIndex={0}>
      <table className="border-collapse text-left">
        <thead className="bg-card text-sm text-soft">
          <tr>
            <th scope="col" className="sticky left-0 z-10 min-w-36 bg-card px-4 py-2.5 font-semibold sm:min-w-52">Model</th>
            {days.map((day) => <th key={day} scope="col" aria-label={dayName(day)} className="min-w-11 px-1 py-2.5 text-center font-semibold">{dayName(day, "en", "short").slice(0, 2)}<span className="block text-ink">{Number(day.slice(8))}</span></th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-line">
              <th scope="row" className="sticky left-0 z-10 bg-field px-4 py-2 font-semibold"><Link href={`${base}/models/${row.id}`} className="flex items-center gap-3 hover:underline"><Face name={row.name} src={faces[row.id]} className="w-9 max-sm:hidden" /><span className="wrap-anywhere">{row.name}</span></Link></th>
              {row.cells.map((cell) => <td key={cell.day} className="p-1"><Mark cell={cell} base={base} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Mark({ cell, base }: { cell: Cell; base: string }) {
  if (cell.state === "free") return <span className="sr-only">Free</span>;
  const says = [cellNames[cell.state], ...cell.jobs.map((job) => job.title)].join(": ");
  const look = <Square state={cell.state} />;
  return cell.jobs.length ? <Link href={`${base}/bookings/${cell.jobs[0].id}`} title={says} aria-label={says} className="block w-fit">{look}</Link> : <span title={says}>{look}<span className="sr-only">{says}</span></span>;
}
