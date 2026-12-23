import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor, workspace } from "./helper.mjs";
import { addPerson, newEmail, password } from "./team-steps.mjs";

const account = "/api/studio/account";
const enter = async (email, pass = password) => {
  const call = visitor();
  return { call, status: (await call("POST", "/api/studio/enter", { email, password: pass })).status };
};

test("the account page needs a sign-in", async () => {
  const signedOut = await visitor()("GET", "/account");
  assert.ok(signedOut.headers.get("location")?.endsWith("/enter"));
  for (const [method, path] of [["PUT", ""], ["DELETE", ""], ["PUT", "/email"], ["PUT", "/password"], ["GET", "/data"], ["GET", "/devices"], ["DELETE", "/devices"], ["DELETE", "/devices/x"]]) assert.equal((await visitor()(method, account + path, method === "GET" ? undefined : {})).status, 401, path);
});

test("changing name and email", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  assert.equal((await me.call("PUT", account, { name: "" })).status, 400);
  assert.equal((await me.call("PUT", account, { name: "New Name" })).status, 200);
  const email = newEmail();
  assert.equal((await me.call("PUT", `${account}/email`, { email, password: "wrong" })).status, 403);
  assert.equal((await me.call("PUT", `${account}/email`, { email: other.email, password })).status, 409);
  assert.equal((await me.call("PUT", `${account}/email`, { email: "x", password })).status, 400);
  assert.equal((await me.call("PUT", `${account}/email`, { email, password })).status, 200);
  assert.deepEqual([(await enter(me.email)).status, (await enter(email)).status], [401, 200]);
  const page = (await me.call("GET", "/account")).data;
  assert.ok(page.includes("New Name") && page.includes(email) && page.includes("Recovery codes"));
});

test("a new password signs out other devices", async () => {
  const me = await workspace();
  const second = await enter(me.email);
  const next = "another long password";
  assert.equal((await me.call("PUT", `${account}/password`, { password: "wrong", next })).status, 403);
  assert.equal((await me.call("PUT", `${account}/password`, { password, next: "short" })).status, 400);
  assert.equal((await me.call("PUT", `${account}/password`, { password, next })).status, 200);
  assert.equal((await second.call("GET", `${account}/devices`)).status, 401);
  assert.equal((await me.call("GET", `${account}/devices`)).data.devices.length, 1);
  assert.deepEqual([(await enter(me.email)).status, (await enter(me.email, next)).status], [401, 200]);
});

test("devices are named and signed out one by one", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const [second, third] = [await enter(me.email), await enter(me.email)];
  await second.call("GET", "/account", undefined, { "user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0" });
  const devices = async () => (await me.call("GET", `${account}/devices`)).data.devices;
  const list = await devices();
  assert.equal(list.length, 3);
  assert.equal(list.filter((d) => d.current).length, 1);
  const firefox = list.find((d) => d.name === "Firefox on Linux");
  assert.ok(firefox && !firefox.current);
  assert.equal((await other.call("DELETE", `${account}/devices/${firefox.id}`)).status, 409);
  assert.equal((await me.call("DELETE", `${account}/devices/${firefox.id}`)).status, 200);
  assert.equal((await second.call("GET", `${account}/devices`)).status, 401);
  assert.equal((await me.call("DELETE", `${account}/devices`)).status, 200);
  assert.equal((await third.call("GET", `${account}/devices`)).status, 401);
  assert.equal((await devices()).length, 1);
});

test("password tries are counted for each account", async () => {
  const me = await workspace();
  const answers = [];
  // A new address each time, so only the account's own count can stop it.
  for (let i = 0; i < 21; i++) answers.push((await me.call("PUT", `${account}/email`, { email: newEmail(), password: "wrong" }, { "cf-connecting-ip": `10.9.8.${i}`, "x-real-ip": `10.9.8.${i}` })).status);
  assert.deepEqual([answers[0], answers[19], answers[20]], [403, 403, 429]);
});

test("downloading my data", async () => {
  const me = await workspace();
  await addPerson(me, "viewer");
  const answer = await me.call("GET", `${account}/data`);
  assert.match(answer.headers.get("content-disposition"), /attachment/);
  assert.equal(answer.data.account.email, me.email);
  assert.equal(answer.data.workspaces[0].handle, me.handle);
  assert.equal(answer.data.invites.length, 1);
  assert.equal(answer.data.notifications.length, 1);
  assert.equal(answer.data.history.length, 1);
  assert.ok(!/password|hash/i.test(JSON.stringify(answer.data)));
});

test("deleting an account", async () => {
  const me = await workspace();
  const booker = await addPerson(me, "booker");
  const remove = (who, body) => who.call("DELETE", account, { password, workspaces: [me.handle], ...body });
  assert.equal((await remove(me)).status, 409, "others are still in it");
  assert.ok((await me.call("GET", "/account")).data.includes("can’t delete your account yet"));

  assert.equal((await remove(booker, { password: "wrong", workspaces: [] })).status, 403);
  assert.equal((await remove(booker, { workspaces: [] })).status, 200);
  assert.equal((await booker.call("GET", `${account}/devices`)).status, 401);
  assert.equal((await enter(booker.email)).status, 401);
  assert.equal((await me.call("GET", me.page("team/history"))).status, 200);

  assert.equal((await remove(me, { workspaces: [] })).status, 409, "not warned about the workspace");
  assert.equal((await me.call("GET", me.page())).status, 200);
  assert.equal((await remove(me)).status, 200);
  assert.equal((await enter(me.email)).status, 401);
  // The address is free again, so the workspace really went.
  const next = await workspace();
  assert.equal((await next.call("POST", "/api/studio/workspaces", { name: "Again", handle: me.handle, kind: "solo" })).status, 201);
});

test("a device has a name from the moment it signs in", async () => {
  const me = await workspace();
  const phone = visitor();
  assert.equal((await phone("POST", "/api/studio/enter", { email: me.email, password: me.password }, { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Version/26.0 Mobile Safari/604.1" })).status, 200);
  const { devices } = (await me.call("GET", "/api/studio/account/devices")).data;
  assert.ok(devices.some((device) => device.name === "Safari on iPhone"), JSON.stringify(devices));
  assert.ok(devices.every((device) => device.name));
});
