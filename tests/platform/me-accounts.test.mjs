import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { account } from "./me-helper.mjs";

const today = todayIn("Europe/London");
const password = "a long test password";

test("a model is invited, makes an account, and sees and answers only their own work", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const day = addDays(today, 10);
  const id = await me.booking({ title: "Coat shoot", starts_on: day, notes: "She is difficult" }, [ada], "confirmed");
  await me.booking({ title: "Beas shoot", starts_on: day }, [bea], "confirmed");
  sql("UPDATE job_models SET fee = 98765 WHERE job_id = ?", id);
  const mine = await account(me, ada);
  const home = await mine.page();
  assert.ok(home.includes("Coat shoot") && home.includes("Can you do this job?") && home.includes("Waiting for you (1)"));
  const work = await mine.page("work");
  for (const text of ["Beas shoot", "difficult", "987.65", "98765"]) assert.ok(!home.includes(text) && !work.includes(text), text);
  await mine.send(200, "POST", "answer", { about: "job", id, answer: "yes", note: "Happy to" });
  assert.equal((await me.read(id)).models[0].answer, "yes");
  assert.ok((await mine.page()).includes("Nothing to answer"));
  const { id: dates } = await mine.send(201, "POST", "", { kind: "unavailable", startsOn: day, endsOn: day, note: "Exam" });
  assert.ok((await mine.page("work")).includes("Exam"));
  await mine.send(200, "DELETE", "", { id: dates });

  // The account opens nothing else: not another model, and not the studio.
  assert.equal((await mine.call("GET", `/me/${bea}`)).status, 404);
  await expect(404, mine.call, "POST", `/api/studio/me/${bea}/answer`, { about: "job", id, answer: "yes" });
  assert.equal((await mine.call("GET", me.page())).status, 404);
  await expect(404, mine.call, "POST", me.api("models"), { name: "Sneaky" });
  // Being in the team isn't enough to open a model's own area either.
  assert.equal((await me.call("GET", `/me/${ada}`)).status, 404);
  assert.equal((await visitor()("POST", `/api/studio/me/${ada}/answer`, {})).status, 401);
  await mine.send(200, "POST", "seen", {});
  const card = (await me.call("GET", me.page(`models/${ada}`))).data;
  assert.ok(card.includes(mine.email) && card.includes("Last looked"));
});

test("signing in takes a model to their own area, not to an empty studio", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const { email, base } = await account(me, ada);
  const call = visitor();
  assert.equal((await expect(200, call, "POST", "/api/studio/enter", { email, password })).handle, null);
  assert.match((await call("GET", "/studio")).headers.get("location") ?? "", /\/me$/);
  assert.ok((await call("GET", "/me")).headers.get("location")?.endsWith(base));
  const data = await expect(200, call, "GET", "/api/studio/account/data");
  assert.equal(data.model_accounts[0].model, "Ada");
});

test("an invite is for one address, works once, and can be cancelled or replaced", async () => {
  const [me, other] = [await agency(), await agency()];
  const ada = await me.model("Ada");
  const invite = async (email, who = "model") => (await me.send(201, "POST", `models/${ada}/accounts`, { email, who })).path;
  const at = `one-${me.handle}@example.com`;
  const first = await invite(at);
  const second = await invite(at);
  const guest = visitor();
  assert.equal((await guest("GET", first)).status, 404, "replaced");
  assert.ok((await guest("GET", second)).data.includes("Ada"));
  await expect(403, guest, "POST", `/api${second}/join`, { name: "Eve", email: `eve-${me.handle}@example.com`, password });
  await expect(400, guest, "POST", `/api${second}/join`, { name: "Ada", email: at, password: "short" });
  await expect(201, guest, "POST", `/api${second}/join`, { name: "Ada", email: at, password });
  await expect(404, visitor(), "POST", `/api${second}/join`, { name: "Ada", email: at, password });
  await me.send(409, "POST", `models/${ada}/accounts`, { email: at, who: "model" });
  await me.send(400, "POST", `models/${ada}/accounts`, { email: `x-${at}`, who: "boss" });

  const third = await invite(`two-${at}`, "guardian");
  const [open] = sql("SELECT id FROM model_invites WHERE model_id = ?", ada);
  await other.send(404, "DELETE", `models/${ada}/accounts/invites/${open.id}`);
  await me.send(403, "POST", `models/${ada}/accounts`, { email: at, who: "model" }, await me.person("viewer"));
  await me.send(200, "DELETE", `models/${ada}/accounts/invites/${open.id}`);
  assert.equal((await guest("GET", third)).status, 404);
});

test("someone with an account elsewhere adds this one, and it closes with the agency's say or when the model leaves", async () => {
  const [me, elsewhere] = [await agency(), await agency()];
  const ada = await me.model("Ada");
  const { path } = await me.send(201, "POST", `models/${ada}/accounts`, { email: elsewhere.email, who: "guardian" });
  assert.equal((await visitor()("POST", `/api${path}`, {})).status, 401);
  await expect(403, me.call, "POST", `/api${path}`, {});
  await expect(200, elsewhere.call, "POST", `/api${path}`, {});
  assert.ok((await elsewhere.call("GET", "/me")).data.includes("as their parent or guardian"));
  assert.ok((await elsewhere.call("GET", `/me/${ada}`)).data.includes("Ada’s work"));
  sql("UPDATE models SET status = 'archived' WHERE id = ?", ada);
  assert.equal((await elsewhere.call("GET", `/me/${ada}`)).status, 404);
  await me.send(409, "POST", `models/${ada}/accounts`, { email: `new-${me.handle}@example.com`, who: "model" });
  sql("UPDATE models SET status = 'active' WHERE id = ?", ada);
  const [{ user_id }] = sql("SELECT user_id FROM model_accounts WHERE model_id = ?", ada);
  await elsewhere.send(404, "DELETE", `models/${ada}/accounts/${user_id}`);
  await me.send(200, "DELETE", `models/${ada}/accounts/${user_id}`);
  await me.send(409, "DELETE", `models/${ada}/accounts/${user_id}`);
  assert.equal((await elsewhere.call("GET", `/me/${ada}`)).status, 404);
  assert.equal((await elsewhere.call("GET", elsewhere.page())).status, 200, "their own workspace is untouched");
});
