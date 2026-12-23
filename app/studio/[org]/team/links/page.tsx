import Link from "next/link";
import { Empty, PageHead, Table } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";
import { openLinks } from "@/lib/platform/team/links";

export const metadata = { title: "Private links" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const links = await openLinks(org);
  return (
    <>
      <PageHead title="Private links" note="Everything someone outside your team can open right now. Open one to see it where it was made, and cancel it there." />
      {links.length ? (
        <Table label="Private links" head={["What it opens", "For", "Works until"]}>
          {links.map((link) => (
            <tr key={link.id}>
              <td className="whitespace-nowrap">{link.what}</td>
              <td className="min-w-48"><Link href={`/studio/${org.handle}/${link.path}`} className="font-semibold wrap-anywhere underline underline-offset-4">{link.name || "No name"}</Link></td>
              <td className="whitespace-nowrap">{link.ends}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty><p>No links are open. When you share a call sheet, a package, an invoice or a model’s page, it shows here until it ends.</p></Empty>}
    </>
  );
}
