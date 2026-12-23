"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { splitList } from "@/lib/platform/models/rules";
import type { Details } from "@/lib/platform/models/types";
import { Area, Button, ButtonLink, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { useUnsaved } from "../use-unsaved";

/** Adds a model, or changes one when `id` is given. `seen` marks how it looked when the page opened. */
export function ModelForm({ handle, id, seen, start, tagsInUse, skillsInUse }: { handle: string; id?: string; seen?: string; start?: Details; tagsInUse: string[]; skillsInUse: string[] }) {
  const router = useRouter();
  const { send, busy, problem } = useSend();
  const unsaved = useUnsaved();
  const [tags, setTags] = useState(start?.tags.join(", ") ?? "");
  const [skills, setSkills] = useState(start?.skills.join(", ") ?? "");
  const roster = `/studio/${handle}/models`;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const details = { ...Object.fromEntries(new FormData(event.currentTarget)), tags: splitList(tags), skills: splitList(skills), seen };
    const saved = id ? await send("PUT", `${handle}/models/${id}`, details) : await send<{ id: string }>("POST", `${handle}/models`, details, false);
    if (!saved) return;
    unsaved.clear();
    router.push(`${roster}/${id ?? ("id" in saved ? saved.id : "")}`);
  };

  return (
    <form onSubmit={submit} onInput={unsaved.touch} className="grid max-w-[820px] gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Name" name="name" maxLength={120} required defaultValue={start?.name} />
        <Input label="Pronouns" name="pronouns" maxLength={40} defaultValue={start?.pronouns} />
        <Input label="Email" name="email" type="email" maxLength={200} defaultValue={start?.email} />
        <Input label="Phone" name="phone" type="tel" maxLength={40} defaultValue={start?.phone} />
        <Input label="Date of birth" name="bornOn" type="date" min="1900-01-01" defaultValue={start?.bornOn ?? ""} />
        <Input label="Base city" name="city" maxLength={80} defaultValue={start?.city} />
      </div>
      <Input label="Languages" name="languages" maxLength={200} defaultValue={start?.languages} />
      <LabelsField label="Tags, with commas between them" value={tags} onChange={setTags} inUse={tagsInUse} />
      <LabelsField label="Skills, with commas between them" value={skills} onChange={setSkills} inUse={skillsInUse} />
      <Area label="Notes" name="notes" rows={5} maxLength={4000} defaultValue={start?.notes} />
      <p className="text-soft">Email, phone, date of birth and notes are only shown to people who can change records.</p>
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" look="red" disabled={busy}>{id ? "Save changes" : "Add model"}</Button>
        <ButtonLink href={id ? `${roster}/${id}` : roster} look="quiet">Cancel</ButtonLink>
      </div>
    </form>
  );
}

function LabelsField({ label, value, onChange, inUse }: { label: string; value: string; onChange: (value: string) => void; inUse: string[] }) {
  const chosen = new Set(splitList(value).map((item) => item.toLowerCase()));
  const others = inUse.filter((item) => !chosen.has(item.toLowerCase())).slice(0, 20);
  return (
    <div>
      <Input label={label} value={value} onChange={(event) => onChange(event.target.value)} />
      {others.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {others.map((item) => <button key={item} type="button" onClick={() => onChange([...splitList(value), item].join(", "))} className="min-h-11 rounded-full border-2 border-line px-4 hover:border-ink"><span className="sr-only">Add </span>{item}</button>)}
        </div>
      )}
    </div>
  );
}
