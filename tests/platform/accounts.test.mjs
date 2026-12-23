import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPassword, hashPassword } from "../../lib/platform/secrets.ts";
import { moneyText, readMoney } from "../../lib/platform/money.ts";
import { visitor, workspace } from "./helper.mjs";

test("passwords are salted and checked", async () => {
  const [a, b] = await Promise.all([hashPassword("correct horse battery"), hashPassword("correct horse battery")]);
  assert.notEqual(a, b);
  assert.equal(await checkPassword("correct horse battery", a), true);
  assert.equal(await checkPassword("wrong", a), false);
  assert.equal(await checkPassword("anything", undefined), false);
});

test("money is exact", () => {
  assert.deepEqual(["1,250.50", "£3", "0.1", "19.99", "1.234", "-5", "x", ""].map(readMoney), [125050, 300, 10, 1999, null, null, null, null]);
  assert.equal(moneyText(125050, "GBP"), "£1,250.50");
});

test("sign up, sign out, sign in", async () => {
  const me = await workspace();
  assert.equal((await me.call("GET", me.page())).status, 200);
  assert.equal((await me.call("POST", "/api/studio/leave", {})).status, 200);
  assert.equal((await me.call("GET", "/api/studio/workspaces")).status, 401);
  assert.equal((await me.call("POST", "/api/studio/enter", { email: me.email, password: "not the password" })).status, 401);
  const back = await me.call("POST", "/api/studio/enter", { email: me.email.toUpperCase(), password: me.password });
  assert.deepEqual([back.status, back.data.handle], [200, me.handle]);
});

test("bad sign-ups are refused", async () => {
  const me = await workspace();
  const good = { name: "A", email: "new@example.com", password: "a long test password", workspace: "A", handle: "fine-name", kind: "solo" };
  const refused = async (part, status) => assert.equal((await visitor()("POST", "/api/studio/join", { ...good, ...part })).status, status, JSON.stringify(part));
  await refused({ password: "short" }, 400);
  await refused({ email: "x" }, 400);
  await refused({ kind: "x" }, 400);
  for (const handle of ["ab", "-abc", "a--b", "a b c", "é-abc"]) await refused({ handle }, 400);
  await refused({ handle: "admin" }, 409);
  await refused({ handle: me.handle }, 409);
  await refused({ email: me.email }, 409);
});

test("other people's workspaces look like they don't exist", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  assert.equal((await me.call("GET", other.page())).status, 404);
  const signedOut = await visitor()("GET", me.page());
  assert.ok([302, 303, 307, 308].includes(signedOut.status), String(signedOut.status));
  assert.equal(signedOut.headers.get("location")?.endsWith("/enter"), true);
});

test("a second workspace", async () => {
  const me = await workspace();
  assert.equal((await me.call("POST", "/api/studio/workspaces", { name: "Two", handle: `${me.handle}-b`, kind: "solo" })).status, 201);
  assert.equal((await me.call("GET", "/api/studio/workspaces")).data.workspaces.length, 2);
  assert.equal((await me.call("POST", "/api/studio/workspaces", { name: "Two", handle: `${me.handle}-c`, kind: "solo" }, { origin: "https://evil.example" })).status, 403);
});

test("guessing a password is blocked", async () => {
  const me = await workspace();
  const guesser = visitor();
  const answers = [];
  for (let i = 0; i < 11; i++) answers.push((await guesser("POST", "/api/studio/enter", { email: me.email, password: "nope" })).status);
  assert.deepEqual([answers[0], answers[10]], [401, 429]);
});
