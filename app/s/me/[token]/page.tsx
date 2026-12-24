import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AcceptInvite, JoinByInvite, SignInFirst } from "@/components/studio/team/accept";
import { Card } from "@/components/studio/ui";
import { findModelInvite } from "@/lib/platform/me/accounts";
import { pageUser } from "@/lib/platform/session";
import { whenText } from "@/lib/platform/team/time";

export const dynamic = "force-dynamic";
// The link is a secret, so it isn't passed on to other sites.
export const metadata: Metadata = { title: "Your account", robots: { index: false, follow: false }, referrer: "same-origin" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invite, user] = await Promise.all([findModelInvite(token), pageUser()]);
  if (!invite) notFound();
  return (
    <main className="mx-auto grid max-w-[560px] gap-5 px-5 py-12">
      <h1 className="text-5xl wrap-anywhere">{invite.model} at {invite.org}</h1>
      <p>{invite.who === "guardian" ? `${invite.org} has invited you, as ${invite.model}’s parent or guardian, to follow their work.` : `${invite.org} has invited you to your own account.`} You can see jobs and castings, answer them, and say which days don’t work.</p>
      <p className="text-soft">This link works once, until {whenText(invite.expires_at, invite.timezone)}.</p>
      {user ? (
        <Card><AcceptInvite kind="me" token={token} email={user.email} matches={user.email === invite.email} /></Card>
      ) : (
        <>
          <Card title="Create an account"><JoinByInvite kind="me" token={token} /></Card>
          <Card title="Already have one?"><SignInFirst /></Card>
        </>
      )}
    </main>
  );
}
