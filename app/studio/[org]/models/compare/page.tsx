import type { Metadata } from "next";
import Link from "next/link";
import { Pick } from "@/components/studio/bookings/pick";
import { photoSrc } from "@/components/studio/models/badges";
import { Badge, Button, Empty, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { listCore } from "@/lib/platform/core";
import { compareModels, MOST_COMPARED } from "@/lib/platform/models/compare";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Compare models" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ m?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { handle, id: orgId } = member.org;
  const asked = [(await searchParams).m ?? []].flat().filter(Boolean);
  const [everyone, { models, rows }] = await Promise.all([listCore("models", orgId), compareModels(member, asked)]);
  const options = everyone.filter((m) => m.status !== "archived" || asked.includes(m.id)).map((m) => ({ value: m.id, name: m.name }));
  const base = `/studio/${handle}/models`;
  return (
    <>
      <PageHead title="Compare models" note="Their latest measurements, side by side." />
      {/* A plain form, so each comparison has its own address to send to a colleague. */}
      <form key={asked.join()} className="mb-6 flex flex-wrap items-end gap-3">
        {Array.from({ length: MOST_COMPARED }, (_, i) => <Pick key={i} label={`Model ${i + 1}`} name="m" defaultValue={models[i]?.id ?? ""} empty="Nobody" options={options} />)}
        <Button type="submit">Compare</Button>
      </form>
      {models.length === 0 ? <Empty><p>Choose two or more models to see them next to each other.</p></Empty> : (
        <div className="overflow-x-auto rounded-[14px] border border-line bg-field" role="region" aria-label="Comparison" tabIndex={0}>
          <table className="w-full table-fixed border-collapse text-left" style={{ minWidth: 130 + models.length * 170 }}>
            <thead>
              <tr>
                <td className="w-[130px] p-4" />
                {models.map((m) => (
                  <th key={m.id} scope="col" className="p-4 align-top">
                    <Link href={`${base}/${m.id}`} className="grid gap-2 hover:underline">
                      {m.cover ? <img src={photoSrc(handle, m.id, m.cover)} alt="" className="aspect-4/5 w-full max-w-[200px] rounded-[10px] bg-line object-cover object-[50%_20%]" /> : <span className="grid aspect-4/5 max-w-[200px] place-items-center rounded-[10px] bg-card text-sm font-normal text-soft">No photo yet</span>}
                      <span className="text-lg wrap-anywhere">{m.name}</span>
                    </Link>
                    {m.minor && <Badge tone="bad">Under 18</Badge>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((name) => <tr key={name} className="border-t border-line"><th scope="row" className="p-4 align-top font-normal text-soft">{name}</th>{models.map((m) => <td key={m.id} className="p-4 align-top font-semibold wrap-anywhere">{m.facts[name] ?? "–"}</td>)}</tr>)}
              <tr className="border-t border-line text-sm text-soft"><th scope="row" className="p-4 font-normal">Measured</th>{models.map((m) => <td key={m.id} className="p-4">{m.takenOn ? shortDay(m.takenOn) : "Not yet"}</td>)}</tr>
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
