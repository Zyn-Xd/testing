// Shared by the bookings tests. Models, clients and roles are made through their own modules' APIs.
import assert from "node:assert/strict";
import { visitor, workspace } from "./helper.mjs";

/** Sends a request and checks its status. Answers with the data. */
export async function expect(status, call, method, path, body) {
  const answer = await call(method, path, body);
  assert.equal(answer.status, status, `${method} ${path}: ${JSON.stringify(answer.data).slice(0, 300)}`);
  return answer.data;
}

export async function agency() {
  const me = await workspace();
  const send = (status, method, path, body, call = me.call) => expect(status, call, method, me.api(path), body);
  return {
    ...me,
    send,
    model: async (name) => (await send(201, "POST", "models", { name })).id,
    client: async (name) => (await send(201, "POST", "clients", { name, type: "brand" })).id,
    /** A booking, with its models and status set if asked for. */
    async booking(fields, models = [], status) {
      const { id } = await send(201, "POST", "bookings", { title: "Shoot", ...fields });
      for (const model of models) await send(201, "POST", `bookings/${id}/models`, { model });
      if (status) await send(200, "POST", `bookings/${id}/status`, { from: "enquiry", to: status });
      return id;
    },
    read: async (id, call) => (await send(200, "GET", `bookings/${id}`, undefined, call)).booking,
    /** Someone else in this workspace. */
    async person(role) {
      const email = `${role}-${me.handle}@example.com`;
      const { path } = await send(201, "POST", "team/invites", { email, role, days: 1 });
      const call = visitor();
      await expect(201, call, "POST", `/api${path}/join`, { name: `The ${role}`, email, password: "a long test password" });
      return call;
    },
  };
}
