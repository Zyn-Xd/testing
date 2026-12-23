import Link from "next/link";
import { PageLinks } from "@/components/studio/castings/page-links";
import { ButtonLink, Empty, PageHead, Table } from "@/components/studio/ui";
import { listPackages } from "@/lib/platform/castings/packages";
import { pageNumber } from "@/lib/platform/castings/pages";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Packages" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const { org, role } = await pageMember((await params).org);
  const page = pageNumber((await searchParams).page);
  const { packages, more } = await listPackages(org.id, page);
  const base = `/studio/${org.handle}/castings`;
  return (
    <>
      <p className="mb-3"><Link href={base} className="font-semibold underline underline-offset-4">All castings</Link></p>
      <PageHead title="Packages" note="Models picked for a client to look through and answer.">{can(role, "write") && <ButtonLink look="red" href={`${base}/packages/new`}>New package</ButtonLink>}</PageHead>
      {packages.length ? (
        <Table label="Packages" head={["Package", "Client", "Models", "Answered", "Working links"]}>
          {packages.map((p) => (
            <tr key={p.id}>
              <td><Link href={`${base}/packages/${p.id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{p.title}</Link></td>
              <td>{p.client_name ?? "None"}</td><td>{p.models}</td><td>{p.answered}</td><td>{p.live_links}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty><p>{page > 1 ? "There’s nothing on this page." : `No packages yet.${can(role, "write") ? " Make one, then share it with a client through a private link." : ""}`}</p></Empty>}
      <PageLinks path={`${base}/packages`} page={page} more={more} />
    </>
  );
}
