import { ModelForm } from "@/components/studio/models/model-form";
import { PageHead } from "@/components/studio/ui";
import { labelsInUse } from "@/lib/platform/models/find";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Add a model" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "write");
  const { tags, skills } = await labelsInUse(org.id);
  return (
    <>
      <PageHead title="Add a model" note="Only the name is needed. Photos and measurements come next." />
      <ModelForm handle={org.handle} tagsInUse={tags} skillsInUse={skills} />
    </>
  );
}
