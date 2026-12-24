"use client";

import { roleNames } from "@/lib/platform/permissions";
import { type Person, rolesToGive, whyNotChange, whyNotRemove } from "@/lib/platform/team/rules";
import type { Role } from "@/lib/platform/types";
import { Badge, Button, Problem } from "../ui";
import { useSend } from "../use-send";
import { Pick } from "../pick";

export type ShownPerson = Person & { name: string; email?: string; since: string };

export function PeopleList({ handle, me, people }: { handle: string; me: Person; people: ShownPerson[] }) {
  const owners = people.filter((p) => p.role === "owner").length;
  return <ul className="grid gap-3">{people.map((person) => <Row key={person.id} {...{ handle, me, person, owners }} />)}</ul>;
}

function Row({ handle, me, person, owners }: { handle: string; me: Person; person: ShownPerson; owners: number }) {
  const { send, busy, problem } = useSend();
  const isMe = person.id === me.id;
  const path = `${handle}/team/members/${person.id}`;
  const choices = rolesToGive(me.role).filter((role) => role === person.role || !whyNotChange(me, person, role, owners));
  const change = async (role: Role) => {
    // Lowering your own role can't be undone by you.
    if (isMe && !confirm(`Change your own role to ${roleNames[role].toLowerCase()}? Someone else would have to change it back.`)) return;
    await send("PUT", path, { role });
  };
  const remove = async () => {
    if (!confirm(isMe ? "Leave this workspace? You’ll need a new invite to come back." : `Remove ${person.name} from this workspace? They lose access straight away.`)) return;
    if ((await send("DELETE", path, undefined, !isMe)) && isMe) location.assign("/studio");
  };
  return (
    <li className="rounded-[28px] bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <b className="text-xl [overflow-wrap:anywhere]">{person.name}</b> {isMe && <Badge>You</Badge>}
          {person.email && <p className="[overflow-wrap:anywhere]">{person.email}</p>}
          <p className="text-soft">Joined {person.since}</p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {choices.length > 1 ? (
            <Pick label={`Role of ${person.name}`} options={choices.map((role) => [role, roleNames[role]])} value={person.role} disabled={busy} onChange={(e) => change(e.target.value as Role)} />
          ) : (
            <Badge>{roleNames[person.role]}</Badge>
          )}
          {!whyNotRemove(me, person, owners) && <Button look="quiet" disabled={busy} onClick={remove} aria-label={isMe ? undefined : `Remove ${person.name}`}>{isMe ? "Leave" : "Remove"}</Button>}
        </div>
      </div>
      {isMe && me.role === "owner" && owners < 2 && <p className="mt-3 text-soft">You’re the only owner, so you can’t leave until someone else is one.</p>}
      <Problem>{problem}</Problem>
    </li>
  );
}
