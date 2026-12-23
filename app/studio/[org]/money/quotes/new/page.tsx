import { EditorFor } from "@/components/studio/money/editor-for";
import { PageHead } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  return <><PageHead title="New quote" /><EditorFor org={org} kind="quote" /></>;
}
