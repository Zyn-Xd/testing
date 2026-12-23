import Link from "next/link";
import { DeletePackage } from "@/components/studio/castings/delete-package";
import { PackageLinks } from "@/components/studio/castings/package-links";
import { Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { packageDetail } from "@/lib/platform/castings/packages";
import { found } from "@/lib/platform/castings/pages";
import { answerNames, answers as answerKinds, dayIn, linkState } from "@/lib/platform/castings/rules";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

const tones = { yes: "good", maybe: "warn", no: "bad" } as const;

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org, role } = await pageMember(handle);
  const { pack, items, links, answers } = await found(packageDetail(org.id, id));
  const canWrite = can(role, "write");
  const base = `/studio/${org.handle}/castings`;
  const now = Date.now();
  const linkNames = new Map(links.map((link) => [link.id, link.name]));
  const given = answers.filter((a) => a.answer || a.comment);
  return (
    <>
      <p className="mb-3"><Link href={`${base}/packages`} className="font-semibold underline underline-offset-4">All packages</Link></p>
      <PageHead title={pack.title} note={pack.client_name ? `For ${pack.client_name}` : undefined}>
        {canWrite && <><ButtonLink small look="quiet" href={`${base}/packages/${pack.id}/edit`}>Edit</ButtonLink><DeletePackage handle={org.handle} id={pack.id} title={pack.title} /></>}
      </PageHead>
      {pack.casting_id && <p className="mb-5">For the casting <Link href={`${base}/${pack.casting_id}`} className="font-semibold underline underline-offset-4">{pack.casting_title}</Link></p>}
      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Models and answers">
          <p className="text-soft">{given.length ? answerKinds.map((kind) => `${answerNames[kind]}: ${given.filter((a) => a.answer === kind).length}`).join(", ") : "No answers yet."}</p>
          {pack.intro && <p className="mt-4 whitespace-pre-line wrap-anywhere">{pack.intro}</p>}
          <ol className="mt-4 divide-y divide-line">
            {items.map((item, i) => (
              <li key={item.model_id} className="py-4">
                <b>{i + 1}. {item.name}</b>
                {item.note && <p className="whitespace-pre-line wrap-anywhere text-soft">{item.note}</p>}
                <ul className="mt-2 grid gap-2">
                  {given.filter((a) => a.model_id === item.model_id).map((a) => (
                    <li key={a.link_id} className="wrap-anywhere">{linkNames.get(a.link_id)}: {a.answer ? <Badge tone={tones[a.answer]}>{answerNames[a.answer]}</Badge> : "no answer"}{a.comment && <span className="block whitespace-pre-line">“{a.comment}”</span>}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </Card>
        <PackageLinks handle={org.handle} id={pack.id} canWrite={canWrite} links={links.map((link) => ({ id: link.id, name: link.name, opens: link.opens, state: linkState(link, now), ends: dayName(dayIn(org.timezone, link.expires_at), "en", "short") }))} />
      </div>
    </>
  );
}
