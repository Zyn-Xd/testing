import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NewWorkspaceForm } from "@/components/studio/account-forms";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { clientsOf } from "@/lib/platform/client-area/visit";
import { modelsOf } from "@/lib/platform/me/visit";
import { orgsOf } from "@/lib/platform/orgs";
import { roleNames } from "@/lib/platform/permissions";
import { pageUser } from "@/lib/platform/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your workspaces", robots: { index: false } };

export default async function Page() {
  const user = await pageUser();
  if (!user) redirect("/enter");
  const [orgs, models, clients] = await Promise.all([orgsOf(user.id), modelsOf(user.id), clientsOf(user.id)]);
  if (!orgs.length && models.length && !clients.length) redirect("/me");
  if (!orgs.length && clients.length && !models.length) redirect("/client");
  return (
    <main className="mx-auto max-w-[820px] px-[max(4vw,18px)] py-12">
      <PageHead title="Your workspaces" note={`Signed in as ${user.email}`}>{models.length > 0 && <ButtonLink href="/me" look="quiet">Your work as a model</ButtonLink>}{clients.length > 0 && <ButtonLink href="/client" look="quiet">Your work as a client</ButtonLink>}</PageHead>
      <ul className="mb-8 grid gap-3">
        {orgs.map((org) => <li key={org.id}><Link href={`/studio/${org.handle}`} className="flex items-center justify-between gap-4 rounded-[28px] bg-card p-6 hover:inset-ring-2 hover:inset-ring-ink"><b className="text-xl">{org.name}</b><span className="text-soft">{roleNames[org.role]}</span></Link></li>)}
      </ul>
      <Card title="Start another"><NewWorkspaceForm /></Card>
    </main>
  );
}
