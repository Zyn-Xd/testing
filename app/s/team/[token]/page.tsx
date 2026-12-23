import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AcceptInvite, JoinByInvite, SignInFirst } from "@/components/studio/team/accept";
import { Card } from "@/components/studio/ui";
import { roleNames } from "@/lib/platform/permissions";
import { pageUser } from "@/lib/platform/session";
import { findInvite } from "@/lib/platform/team/invites";
import { roleNotes } from "@/lib/platform/team/rules";
import { whenText } from "@/lib/platform/team/time";

export const dynamic = "force-dynamic";
// The link is a secret, so it isn't passed on to other sites.
export const metadata: Metadata = { title: "Invite", robots: { index: false, follow: false }, referrer: "same-origin" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invite, user] = await Promise.all([findInvite(token), pageUser()]);
  if (!invite) notFound();
  return (
    <main className="mx-auto grid max-w-[560px] gap-5 px-5 py-12">
      <h1 className="text-5xl [overflow-wrap:anywhere]">Join {invite.org.name}</h1>
      <p>You’re invited as a <b>{roleNames[invite.role].toLowerCase()}</b>. {roleNotes[invite.role]}</p>
      <p className="text-soft">This link works once, until {whenText(invite.expires_at, invite.org.timezone)}.</p>
      {user ? (
        <Card><AcceptInvite token={token} email={user.email} matches={user.email === invite.email} /></Card>
      ) : (
        <>
          <Card title="Create an account"><JoinByInvite token={token} /></Card>
          <Card title="Already have one?"><SignInFirst /></Card>
        </>
      )}
    </main>
  );
}
