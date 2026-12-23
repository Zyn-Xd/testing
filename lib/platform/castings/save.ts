import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { newId } from "../secrets";
import type { Member } from "../types";

/** A history line that is only written if the statement just before it in the batch changed something. */
export const loggedIfChanged = ({ org, user }: Member, action: string, subject: string, subjectId: string) =>
  env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE changes() > 0").bind(newId(), org.id, user.id, action, subject, subjectId, Date.now());

/** Turns a rule the database enforces into a message that is safe to show. */
export function refuseFor(reasons: Record<string, string>) {
  return (error: unknown): never => {
    const found = Object.keys(reasons).find((name) => String(error).includes(name));
    throw found ? new Refuse(409, reasons[found]) : error;
  };
}
export const changedMeanwhile = () => new Refuse(409, "Someone else has just changed this. Reload the page and look again.");
