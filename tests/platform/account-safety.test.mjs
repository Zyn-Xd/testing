import assert from "node:assert/strict";
import { test } from "node:test";
import { appLink, codeAt, newRecoveryCode, stepAt, stepOf, tidyRecoveryCode, toBase32 } from "../../lib/platform/team/codes.ts";
import { visitor, workspace } from "./helper.mjs";

const account = "/api/studio/account";
const next = "another long password";
const enter = (me, body = {}) => visitor()("POST", "/api/studio/enter", { email: me.email, password: me.password, ...body });
const codesFor = async (me) => (await me.call("POST", `${account}/codes`, { password: me.password })).data.codes;

test("app codes match the published examples", async () => {
  const secret = toBase32(new TextEncoder().encode("12345678901234567890"));
  for (const [seconds, code] of [[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [20000000000, "353130"]]) assert.equal(await codeAt(secret, stepAt(seconds * 1000)), code);
  assert.equal(await stepOf(secret, "287082", 85_000), 1, "half a minute late");
  assert.equal(await stepOf(secret, "287082", 125_000), null, "too late");
  assert.match(appLink(secret, "a@example.com", "Name"), /^otpauth:\/\/totp\/Name%3Aa%40example.com\?secret=/);
});

test("recovery codes forgive how they are typed", () => {
  assert.match(newRecoveryCode(), /^[A-Z2-7]{4}-[A-Z2-7]{4}-[A-Z2-7]{4}$/);
  assert.equal(tidyRecoveryCode(" abcd efgh-2345 "), "ABCDEFGH2345");
  for (const bad of ["", "123456", "ABCD-EFGH-234", null, "ABCD-EFGH-2341"]) assert.equal(tidyRecoveryCode(bad), "", String(bad));
});

test("a recovery code changes a forgotten password, once", async () => {
  const me = await workspace();
  assert.equal((await me.call("POST", `${account}/codes`, { password: "wrong" })).status, 403);
  const old = await codesFor(me);
  const codes = await codesFor(me);
  assert.equal(new Set([...old, ...codes]).size, 20);
  const recover = (code, body = {}) => visitor()("POST", "/api/studio/recover", { email: me.email, code, next, ...body });
  assert.equal((await recover(old[0])).status, 401, "replaced codes end");
  assert.equal((await recover(codes[0], { email: "nobody@example.com" })).status, 401);
  assert.equal((await recover(codes[0], { next: "short" })).status, 400);
  const answer = await recover(codes[0].toLowerCase());
  assert.equal(answer.status, 200);
  assert.equal(answer.headers.get("set-cookie"), null, "it doesn't sign anyone in");
  assert.equal((await me.call("GET", `${account}/devices`)).status, 401, "devices are signed out");
  assert.equal((await enter(me)).status, 401);
  assert.equal((await enter(me, { password: next })).status, 200);
  assert.equal((await recover(codes[0])).status, 401, "used");
});

test("someone else's code doesn't work", async () => {
  const [me, other] = [await workspace(), await workspace()];
  const [code] = await codesFor(other);
  assert.equal((await visitor()("POST", "/api/studio/recover", { email: me.email, code, next })).status, 401);
});

test("two-step sign-in", async () => {
  const me = await workspace();
  assert.equal((await me.call("PUT", `${account}/two-step`, { code: "123456" })).status, 409, "not started");
  assert.equal((await me.call("POST", `${account}/two-step`, { password: "wrong" })).status, 403);
  const { secret } = (await me.call("POST", `${account}/two-step`, { password: me.password })).data;
  assert.equal((await enter(me)).data.handle, me.handle, "not on until a code is checked");
  assert.equal((await me.call("PUT", `${account}/two-step`, { code: "000" })).status, 400);
  const step = stepAt(Date.now());
  const on = await me.call("PUT", `${account}/two-step`, { code: await codeAt(secret, step) });
  assert.equal(on.status, 200);
  assert.equal(on.data.codes.length, 10, "codes come with it");

  const asked = await enter(me);
  assert.deepEqual([asked.status, asked.data, asked.headers.get("set-cookie")], [200, { needsCode: true }, null]);
  assert.equal((await enter(me, { password: "wrong", code: "123456" })).data.error, "That email and password don’t match.");
  assert.equal((await enter(me, { code: "000000" })).status, 401);
  assert.equal((await enter(me, { code: await codeAt(secret, step) })).status, 401, "already used");
  const code = await codeAt(secret, step + 1);
  assert.equal((await enter(me, { code })).status, 200);
  assert.equal((await enter(me, { code })).status, 401);
  assert.equal((await enter(me, { code: on.data.codes[0] })).status, 200, "a recovery code stands in for the phone");

  assert.equal((await visitor()("POST", "/api/studio/recover", { email: me.email, code: on.data.codes[1], next })).status, 200);
  assert.equal((await enter(me, { password: next })).data.needsCode, true, "a new password doesn't turn it off");
  const again = visitor();
  await again("POST", "/api/studio/enter", { email: me.email, password: next, code: on.data.codes[2] });
  assert.equal((await again("POST", `${account}/two-step`, { password: next })).status, 409, "already on");
  assert.equal((await again("DELETE", `${account}/two-step`, { password: next })).status, 200);
  assert.equal((await enter(me, { password: next })).data.handle, me.handle);
});
