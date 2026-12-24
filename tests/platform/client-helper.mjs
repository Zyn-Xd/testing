// Shared by the tests of clients' own accounts.
import { expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

let count = 0;
/** Gives someone at a client an account and signs in with it. `send` asks the account's own API. */
export async function clientAccount(me, clientId, { money = false, name = "Cam Client" } = {}) {
  const email = `for-${++count}-${me.handle}@example.com`;
  const { path } = await expect(201, me.call, "POST", me.api(`clients/${clientId}/accounts`), { email, money });
  const call = visitor();
  await expect(201, call, "POST", `/api${path}/join`, { name, email, password: "a long test password" });
  const base = `/client/${clientId}`;
  return {
    call, email, path, base,
    page: (at = "", status = 200) => expect(status, call, "GET", `${base}${at && `/${at}`}`),
    send: (status, method, at, body) => expect(status, call, method, `/api/studio/as/${clientId}${at && `/${at}`}`, body),
  };
}
