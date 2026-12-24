import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, whole } from "../input";
import { logged } from "../orgs";
import { notify } from "../team/notify";
import { mustHaveChanged } from "../team/save";
import type { Member } from "../types";
import { change } from "./change";
import { getRun, type Run, type RunLine } from "./pay-runs";

/* A second person's yes before a pay run is paid. The database refuses to mark a run as paid without it (0191), so this is for saying so earlier and in words. */

const CAN_PAY = "SELECT count(*) FROM members WHERE org_id = ?1 AND role IN ('owner', 'manager')";

/** Whether the rule is on, and how many people here could be the second one. */
export async function getApproval(orgId: string) {
  const row = await env.DB.prepare(`SELECT coalesce((SELECT second_person FROM pay_rules WHERE org_id = ?1), 0) AS needed, (${CAN_PAY}) AS people`).bind(orgId).first<{ needed: number; people: number }>();
  return { needed: row?.needed === 1, people: row?.people ?? 0 };
}

/** Everyone else who sees money hears about it, so nobody can quietly turn it off, pay themselves and turn it on again. */
export async function saveApproval(member: Member, input: Input) {
  const { org, user } = member;
  if (typeof input.needed !== "boolean") throw new Refuse(400, "Say whether a second person is needed.");
  const { needed } = input;
  const now = await getApproval(org.id);
  if (needed === now.needed) throw new Refuse(409, "It’s already set like that. Reload the page.");
  if (needed && now.people < 2) throw new Refuse(409, "Nobody else here can see money yet. Add another manager first, or no run could ever be paid.");
  await change([
    env.DB.prepare(
      `INSERT INTO pay_rules (org_id, second_person, updated_at) SELECT ?1, ?2, ?3 WHERE ?2 = 0 OR (${CAN_PAY}) >= 2
       ON CONFLICT (org_id) DO UPDATE SET second_person = excluded.second_person, updated_at = excluded.updated_at`,
    ).bind(org.id, needed ? 1 : 0, Date.now()),
    mustHaveChanged(),
    notify(org.id, { to: "money", except: user.id, text: needed ? `${user.name} made pay runs need a second person’s approval` : `${user.name} turned off the second person’s approval of pay runs`, path: "money/runs/approval" }),
    logged(member, needed ? "made pay runs need a second person" : "stopped pay runs needing a second person", ""),
  ]);
}

export type Standing = "approved" | "waiting" | "changed" | "bank";
/** Where a draft stands. A yes counts for one version of the run, and only while the bank details stay as they were. */
export function standing(run: Run, lines: RunLine[]): Standing {
  if (run.approved_version === null) return "waiting";
  if (run.approved_version !== run.version) return "changed";
  return lines.some(({ bank }) => bank && bank.changed_at >= (run.approved_at ?? 0)) ? "bank" : "approved";
}
export const standingWords: Record<Standing, string> = {
  approved: "Approved",
  waiting: "A second person hasn’t approved this yet.",
  changed: "This was changed after it was approved, so it needs approving again.",
  bank: "Someone’s bank details changed after this was approved. Check them, then approve it again.",
};

/** Stops anything that would let money move before the yes, while the rule is on. */
export async function mustBeApproved(orgId: string, run: Run, lines: RunLine[]) {
  if (run.state !== "draft" || !(await getApproval(orgId)).needed) return;
  const now = standing(run, lines);
  if (now !== "approved") throw new Refuse(409, standingWords[now]);
}

export async function approveRun(member: Member, id: string, input: Input) {
  const { org, user } = member;
  const { run, lines } = await getRun(org.id, id);
  const version = whole(input.version, "The version", 1, Number.MAX_SAFE_INTEGER - 1);
  if (run.state !== "draft") throw new Refuse(409, "This pay run is already marked as paid.");
  if (!(await getApproval(org.id)).needed) throw new Refuse(409, "Pay runs don’t need approving here.");
  if (!lines.length) throw new Refuse(409, "Nobody is left on this run.");
  if (!run.saved_by) throw new Refuse(409, "This was saved before runs needed approving. Open it, press Save, and ask someone else to approve it.");
  if (run.saved_by === user.id) throw new Refuse(403, "You saved this run last, so someone else has to approve it.");
  if (standing(run, lines) === "approved") throw new Refuse(409, "This is already approved.");
  await change([
    env.DB.prepare("UPDATE pay_runs SET approved_by = ?1, approved_version = version, approved_at = ?2 WHERE id = ?3 AND org_id = ?4 AND state = 'draft' AND version = ?5 AND saved_by <> ?1").bind(user.id, Date.now(), id, org.id, version),
    mustHaveChanged(),
    notify(org.id, { to: [run.saved_by], except: user.id, text: `${user.name} approved the pay run ${run.reference}`, path: `money/runs/${id}` }),
    logged(member, "approved a pay run", run.reference, id),
  ]);
}

/** Anyone who sees money can take the yes back, because stopping a payment should be easy. */
export async function withdrawApproval(member: Member, id: string) {
  const { org, user } = member;
  const { run } = await getRun(org.id, id);
  await change([
    env.DB.prepare("UPDATE pay_runs SET approved_by = NULL, approved_version = NULL, approved_at = NULL WHERE id = ? AND org_id = ? AND state = 'draft' AND approved_version IS NOT NULL").bind(id, org.id),
    mustHaveChanged(),
    notify(org.id, { to: [run.saved_by, run.approved_by].filter((one) => one !== null), except: user.id, text: `${user.name} took back the approval of the pay run ${run.reference}`, path: `money/runs/${id}` }),
    logged(member, "took back the approval of a pay run", run.reference, id),
  ]);
}
