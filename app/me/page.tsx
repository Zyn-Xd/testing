import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ButtonLink, Empty, PageHead } from "@/components/studio/ui";
import { clientsOf } from "@/lib/platform/client-area/visit";
import { modelsOf } from "@/lib/platform/me/visit";
import { orgsOf } from "@/lib/platform/orgs";
import { pageUser } from "@/lib/platform/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your agencies", robots: { index: false } };

export default async function Page() {
  const user = await pageUser();
  if (!user) redirect("/enter");
  const [models, clients, orgs] = await Promise.all([modelsOf(user.id), clientsOf(user.id), orgsOf(user.id)]);
  if (models.length === 1 && !orgs.length && !clients.length) redirect(`/me/${models[0].id}`);
  return (
    <main className="mx-auto max-w-[820px] px-[max(4vw,18px)] py-12">
      <PageHead title="Your agencies" note={`Signed in as ${user.email}`}>
        {orgs.length + clients.length > 0 && <ButtonLink href="/studio" look="quiet">Everything you’re in</ButtonLink>}
        <ButtonLink href="/account" look="quiet">Your account</ButtonLink>
      </PageHead>
      {models.length ? (
        <ul className="grid gap-3">
          {models.map((model) => <li key={model.id}><Link href={`/me/${model.id}`} className="flex flex-wrap items-center justify-between gap-x-4 rounded-[14px] border border-line bg-field p-5 hover:border-soft"><b className="text-xl wrap-anywhere">{model.name}</b><span className="text-soft">{model.org}{model.who === "guardian" && ", as their parent or guardian"}</span></Link></li>)}
        </ul>
      ) : <Empty>No agency has linked this account to a model. If yours should have, ask them for an invite to {user.email}.</Empty>}
    </main>
  );
}
