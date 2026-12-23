"use client";

import { type FormEvent, useState } from "react";
import type { Branch } from "@/lib/platform/branches";
import { Pick } from "./bookings/pick";
import { Button, Input, Problem } from "./ui";
import { useSend } from "./use-send";

/** Puts a model or a booking in a branch as soon as one is chosen. */
export function BranchPick({ handle, kind, id, now, branches }: { handle: string; kind: "models" | "jobs"; id: string; now: string | null; branches: Branch[] }) {
  const { send, busy, problem } = useSend();
  return (
    <div className="max-w-72">
      <Pick label="Branch" empty="No branch" value={now ?? ""} disabled={busy} onChange={(event) => send("PUT", `${handle}/team/branches/move`, { kind, id, branch: event.target.value })} options={branches.map((branch) => ({ value: branch.id, name: branch.name }))} />
      <Problem>{problem}</Problem>
    </div>
  );
}

/** Adds a branch, or changes the one it's given. */
export function BranchForm({ handle, branch, onDone }: { handle: string; branch?: Branch; onDone?: () => void }) {
  const { send, busy, problem } = useSend();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!(await send(branch ? "PUT" : "POST", `${handle}/team/branches${branch ? `/${branch.id}` : ""}`, Object.fromEntries(new FormData(form))))) return;
    if (!branch) form.reset();
    onDone?.();
  };
  return (
    <form onSubmit={submit} className="grid gap-4">
      <Input label="Name" name="name" maxLength={80} required defaultValue={branch?.name} placeholder="Paris" />
      <Input label="Address" name="address" maxLength={300} defaultValue={branch?.address} />
      <Input label="Phone" name="phone" type="tel" maxLength={40} defaultValue={branch?.phone} />
      <Problem>{problem}</Problem>
      <div className="flex flex-wrap gap-2.5">
        <Button type="submit" small disabled={busy}>{branch ? "Save" : "Add branch"}</Button>
        {onDone && <Button look="quiet" small onClick={onDone}>Not now</Button>}
      </div>
    </form>
  );
}

export function BranchActions({ handle, branch }: { handle: string; branch: Branch }) {
  const { send, busy, problem } = useSend();
  const [editing, setEditing] = useState(false);
  if (editing) return <div className="mt-4 border-t border-line pt-4"><BranchForm handle={handle} branch={branch} onDone={() => setEditing(false)} /></div>;
  const remove = () => confirm(`Delete the ${branch.name} branch? Its models and bookings stay, without a branch.`) && send("DELETE", `${handle}/team/branches/${branch.id}`);
  return (
    <div className="mt-4 flex flex-wrap gap-2.5">
      <Button look="quiet" small onClick={() => setEditing(true)} aria-label={`Change ${branch.name}`}>Change</Button>
      <Button look="quiet" small disabled={busy} onClick={remove} aria-label={`Delete ${branch.name}`}>Delete</Button>
      <Problem>{problem}</Problem>
    </div>
  );
}
