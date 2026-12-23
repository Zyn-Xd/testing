import { SettingsForm } from "@/components/studio/money/settings-form";
import { PageHead } from "@/components/studio/ui";
import { getSettings } from "@/lib/platform/money/settings";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Money settings" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  return <><PageHead title="Money settings" /><SettingsForm handle={org.handle} settings={await getSettings(org.id)} orgName={org.name} /></>;
}
