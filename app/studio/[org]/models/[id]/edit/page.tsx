import { ModelForm } from "@/components/studio/models/model-form";
import { PageHead } from "@/components/studio/ui";
import { labelsInUse } from "@/lib/platform/models/find";
import { editable } from "@/lib/platform/models/profile";
import { markOf } from "@/lib/platform/seen";
import { loadModel } from "../load";

export const metadata = { title: "Edit model" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { member, model } = await loadModel(params, "write");
  const { tags, skills } = await labelsInUse(member.org.id);
  const { name, pronouns, city, languages } = model;
  return (
    <>
      <PageHead title={`Edit ${name}`} />
      <ModelForm handle={member.org.handle} id={model.id} seen={await markOf(editable(model))} start={{ name, pronouns, city, languages, tags: model.tags, skills: model.skills, ...model.private! }} tagsInUse={tags} skillsInUse={skills} />
    </>
  );
}
