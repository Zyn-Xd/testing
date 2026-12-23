import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DeleteAccount } from "@/components/studio/account/delete-account";
import { Devices } from "@/components/studio/account/devices";
import { EmailForm, NameForm, PasswordForm } from "@/components/studio/account/forms";
import { RecoveryCodes, TwoStep } from "@/components/studio/account/safety";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { pageUser } from "@/lib/platform/session";
import { beforeDeleting, listDevices, rememberDevice, sessionHash } from "@/lib/platform/team/account";
import { getSafety } from "@/lib/platform/team/safety";
import { dateText, whenText } from "@/lib/platform/team/time";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your account", robots: { index: false } };

// An account isn't tied to one workspace, so it has no timezone of its own.
const ZONE = "Europe/London";

export default async function Page() {
  const user = await pageUser();
  if (!user) redirect("/enter");
  const visit = await headers();
  const current = await sessionHash(visit);
  await rememberDevice(current, visit.get("user-agent"));
  const [devices, workspaces, safety] = await Promise.all([listDevices(user.id), beforeDeleting(user.id), getSafety(user.id)]);
  return (
    <main className="mx-auto max-w-[820px] px-[max(4vw,18px)] py-12">
      <PageHead title="Your account"><ButtonLink look="quiet" href="/studio">Your workspaces</ButtonLink></PageHead>
      <div className="grid gap-5">
        <Card title="Name"><NameForm name={user.name} /></Card>
        <Card title="Email"><EmailForm key={user.email} email={user.email} /></Card>
        <Card title="Password"><PasswordForm /></Card>
        <Card title="Recovery codes"><RecoveryCodes left={safety.codesLeft} /></Card>
        <Card title="Two-step sign-in"><TwoStep on={safety.twoStep} /></Card>
        <Card title="Signed-in devices">
          <Devices devices={devices.map((d) => ({ id: d.id, name: d.name, seen: d.seen_at && whenText(d.seen_at, ZONE), ends: dateText(d.expires_at, ZONE), current: d.id === current }))} />
        </Card>
        <Card title="Your data">
          <p className="mb-4">A file with your details, workspaces, devices, notifications, announcements, invites and what you’ve done. Models, clients and other records belong to the workspace, so they’re not in it.</p>
          <ButtonLink href="/api/studio/account/data" download>Download my data</ButtonLink>
        </Card>
        <Card title="Delete your account"><DeleteAccount blocking={workspaces.blocking} alone={workspaces.alone} /></Card>
      </div>
    </main>
  );
}
