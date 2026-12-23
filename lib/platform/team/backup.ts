import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import type { Member } from "../types";
import { backedUp } from "./tables";

const ROWS = 1000;
const SECRET = new Set(["hash", "token_hash"]);

/** The whole workspace as one JSON file, read and sent a piece at a time so a big one doesn't fill the memory. Only for owners. */
export function backup(member: Member) {
  if (member.role !== "owner") throw new Refuse(403, "Only an owner can download everything.");
  const { id, handle, name, kind, currency, timezone } = member.org;
  const head = { made_at: new Date().toISOString(), workspace: { id, handle, name, kind, currency, timezone }, not_included: "Photo files, private links and notifications." };
  const text = new TextEncoder();
  async function* parts() {
    yield `${JSON.stringify(head).slice(0, -1)},"people":${JSON.stringify((await env.DB.prepare("SELECT u.id, u.name, u.email, m.role FROM members m JOIN users u ON u.id = m.user_id WHERE m.org_id = ?").bind(id).all()).results)}`;
    for (const table of backedUp) {
      yield `,\n${JSON.stringify(table)}:[`;
      for (let after = 0, first = true; ; ) {
        // Table names come from the list above. rowid keeps each piece starting where the last one ended, even if rows are added meanwhile.
        const { results } = await env.DB.prepare(`SELECT rowid AS _row, * FROM ${table} WHERE org_id = ? AND rowid > ? ORDER BY rowid LIMIT ${ROWS}`).bind(id, after).all<Record<string, unknown> & { _row: number }>();
        for (const { _row, ...row } of results) {
          yield `${first ? "\n" : ",\n"}${JSON.stringify(row, (key, value) => (SECRET.has(key) ? undefined : value))}`;
          first = false;
          after = _row;
        }
        if (results.length < ROWS) break;
      }
      yield "]";
    }
    yield "}\n";
  }
  const pieces = parts();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await pieces.next();
      if (done) controller.close();
      else controller.enqueue(text.encode(value));
    },
    cancel: () => void pieces.return(undefined),
  });
}
