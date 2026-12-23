import { ModelForm } from "@/components/studio/models/model-form";
import { PageHead } from "@/components/studio/ui";
import { labelsInUse } from "@/lib/platform/models/find";
import { loadModel } from "../load";

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { member, model } = await loadModel(params, "write");
  const { tags, skills } = await labelsInUse(member.org.id);
  const { name, pronouns, city, languages } = model;
  return (
    <>
      <PageHead title={`Edit ${name}`} />
      <ModelForm handle={member.org.handle} id={model.id} start={{ name, pronouns, city, languages, tags: model.tags, skills: model.skills, ...model.private! }} tagsInUse={tags} skillsInUse={skills} />
    </>
  );
}
