import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Empty, PageHead } from "@/components/studio/ui";
import { clientPackages } from "@/lib/platform/client-area/packages";
import { pageClient } from "@/lib/platform/client-area/visit";
import { whenText } from "@/lib/platform/team/time";

export const metadata: Metadata = { title: "Models for you" };

export default async function Page({ params }: { params: Promise<{ client: string }> }) {
  const visit = await pageClient((await params).client);
  const packages = await clientPackages(visit);
  return (
    <>
      <PageHead title="Models for you" note={`Picked by ${visit.org}. Open a set and say yes, maybe or no to each person.`} />
      {packages.length ? (
        <ul className="grid gap-3">
          {packages.map((one) => (
            <li key={one.id}>
              <Link href={`/client/${visit.client_id}/models/${one.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[14px] border border-line bg-field p-5 hover:border-soft">
                <span className="min-w-0"><b className="block text-xl wrap-anywhere">{one.title}</b><span className="text-soft">{`${one.models === 1 ? "1 model" : `${one.models} models`}, ${whenText(one.shown_at, visit.timezone)}`}</span></span>
                <Badge tone={one.answered < one.models ? "warn" : "good"}>{one.answered < one.models ? `${one.answered} of ${one.models} answered` : "All answered"}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      ) : <Empty>Nothing here yet. When {visit.org} picks models for you, they show here.</Empty>}
    </>
  );
}
