// Shared by the tests of models' own accounts.
import { expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

let count = 0;
/** Gives a model an account and signs in with it. `send` asks the account's own API. */
export async function account(me, modelId, { who = "model", name = "Ada Test" } = {}) {
  const email = `me-${++count}-${me.handle}@example.com`;
  const { path } = await expect(201, me.call, "POST", me.api(`models/${modelId}/accounts`), { email, who });
  const call = visitor();
  await expect(201, call, "POST", `/api${path}/join`, { name, email, password: "a long test password" });
  const base = `/me/${modelId}`;
  return {
    call, email, path, base,
    page: async (at = "") => (await expect(200, call, "GET", `${base}${at && `/${at}`}`)),
    send: (status, method, at, body) => expect(status, call, method, `/api/studio${base}${at && `/${at}`}`, body),
  };
}
