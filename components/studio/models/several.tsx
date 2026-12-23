"use client";

import { type FormEvent, useState } from "react";
import type { Branch } from "@/lib/platform/branches";
import type { ListedModel } from "@/lib/platform/models/types";
import { Pick } from "../bookings/pick";
import { Button, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { ModelBadges } from "./badges";

const actions = [{ value: "tag", name: "Add a tag" }, { value: "untag", name: "Take off a tag" }, { value: "branch", name: "Move to a branch" }, { value: "active", name: "Make active" }, { value: "paused", name: "Pause" }, { value: "archived", name: "Archive" }];

/** The models on this page as a list to tick, with one change for all of them. */
export function Several({ handle, models, tags, branches }: { handle: string; models: ListedModel[]; tags: string[]; branches: Branch[] }) {
  const { send, busy, problem } = useSend();
  const [ticked, setTicked] = useState<string[]>([]);
  const [action, setAction] = useState("tag");
  const [done, setDone] = useState("");
  const chosen = models.filter((model) => ticked.includes(model.id));
  const all = chosen.length === models.length;
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const count = `${chosen.length} ${chosen.length === 1 ? "model" : "models"}`;
    if (action === "archived" && !confirm(`Archive ${count}? They leave the roster, but nothing is deleted and you can restore them.`)) return;
    setDone("");
    const answer = await send<{ changed: number }>("PUT", `${handle}/models/several`, { action, tag: form.get("tag") ?? "", branch: form.get("branch") ?? "", models: chosen.map((model) => model.id) });
    if (!answer) return;
    setDone(answer.changed === 0 ? "They were like that already." : `Changed ${answer.changed}.`);
    setTicked([]);
  };
  return (
    <form onSubmit={submit} className="grid gap-5">
      <Card title="Change several">
        <div className="flex flex-wrap items-end gap-4">
          <Pick label="What to do" name="action" value={action} onChange={(event) => setAction(event.target.value)} options={branches.length ? actions : actions.filter(({ value }) => value !== "branch")} />
          {(action === "tag" || action === "untag") && <Input label="Tag" name="tag" list="tags-in-use" maxLength={40} required />}
          {action === "branch" && <Pick label="Branch" name="branch" empty="No branch" options={branches.map(({ id, name }) => ({ value: id, name }))} />}
          <datalist id="tags-in-use">{tags.map((tag) => <option key={tag} value={tag} />)}</datalist>
          <Button type="submit" look="red" disabled={busy || !chosen.length}>{chosen.length ? `Change ${chosen.length}` : "Tick some models"}</Button>
          <p role="status" className="self-center">{done}</p>
        </div>
        <Problem>{problem}</Problem>
      </Card>
      <div>
        <TextButton onClick={() => setTicked(all ? [] : models.map((model) => model.id))}>{all ? "Untick all" : "Tick all on this page"}</TextButton>
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {models.map((model) => (
            <li key={model.id} className="border-b border-line">
              <label className="flex min-h-13 items-center gap-3 py-2">
                <input type="checkbox" checked={ticked.includes(model.id)} onChange={(event) => setTicked((now) => (event.target.checked ? [...now, model.id] : now.filter((id) => id !== model.id)))} className="size-5 flex-none accent-red" />
                <span className="mr-auto min-w-0"><b className="font-semibold wrap-anywhere">{model.name}</b>{model.tags.length > 0 && <span className="block text-sm wrap-anywhere text-soft">{model.tags.join(", ")}</span>}</span>
                <ModelBadges status={model.status} minor={model.minor} />
              </label>
            </li>
          ))}
        </ul>
      </div>
    </form>
  );
}
