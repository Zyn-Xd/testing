import type { Metadata } from "next";
import Link from "next/link";
import { BranchActions, BranchForm } from "@/components/studio/branches";
import { Card, PageHead, Table } from "@/components/studio/ui";
import { branchYears, listBranches } from "@/lib/platform/branches";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Branches" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const [branches, { year, rows }] = await Promise.all([listBranches(org.id), branchYears(org)]);
  const of = (id: string | null) => rows.find((row) => row.id === id) ?? { models: 0, bookings: 0, invoiced: 0 };
  const lines = [...branches.map((branch) => ({ key: branch.id, name: branch.name, link: branch.id, ...of(branch.id) })), { key: "none", name: "No branch", link: "none", ...of(null) }];
  const base = `/studio/${org.handle}`;
  return (
    <>
      <PageHead title="Branches" note="For agencies with more than one office. Everyone still sees everything, and can narrow lists to one branch." />
      {branches.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-2xl">{year} so far</h2>
          <Table label={`Branches in ${year}`} head={["Branch", "Active models", "Confirmed and done bookings", "Invoiced before tax"]}>
            {lines.map((line) => (
              <tr key={line.key}>
                <td className="min-w-32 font-semibold wrap-anywhere">{line.name}</td>
                <td><Link href={`${base}/models?branch=${line.link}`} className="underline underline-offset-4">{line.models}</Link></td>
                <td><Link href={`${base}/bookings?branch=${line.link}`} className="underline underline-offset-4">{line.bookings}</Link></td>
                <td className="tabular-nums">{moneyText(line.invoiced, org.currency)}</td>
              </tr>
            ))}
          </Table>
          <p className="mt-2 max-w-none text-sm text-soft">Bookings count in the year they start. An invoice counts for the branch of its booking, and one without a booking counts as no branch.</p>
        </section>
      )}
      <div className="grid items-start gap-5 md:grid-cols-2">
        {branches.map((branch) => (
          <Card key={branch.id} title={branch.name}>
            {branch.address && <p className="wrap-anywhere">{branch.address}</p>}
            {branch.phone && <p>{branch.phone}</p>}
            <BranchActions handle={org.handle} branch={branch} />
          </Card>
        ))}
        <Card title="Add a branch"><BranchForm handle={org.handle} /></Card>
      </div>
    </>
  );
}
