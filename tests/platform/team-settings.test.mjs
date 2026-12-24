import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor, workspace } from "./helper.mjs";
import { addPerson, password } from "./team-steps.mjs";

test("announcements reach everyone, with unread counts", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const viewer = await addPerson(me, "viewer");
  const unread = async (who) => (await who.call("GET", me.api("team/notices"))).data.unread;
  assert.equal(await unread(me), 1, "someone joined");
  assert.equal((await viewer.call("POST", me.api("team/news"), { title: "A", body: "B" })).status, 403);
  assert.equal((await me.call("POST", me.api("team/news"), { title: "", body: "B" })).status, 400);
  const { data } = await me.call("POST", me.api("team/news"), { title: "Office <b>shut</b>", body: "Closed on Friday.\nBack Monday." });
  assert.equal(await unread(viewer), 1);
  assert.equal(await unread(me), 1, "not told about your own");
  const page = await viewer.call("GET", me.page("team/news"));
  // The page's own data also sits in scripts, as text. What's shown has to be escaped.
  const shown = page.data.replace(/<script[\s\S]*?<\/script>/g, "");
  assert.ok(shown.includes("Closed on Friday.") && shown.includes("&lt;b&gt;shut") && !shown.includes("<b>shut"));
  assert.equal((await viewer.call("PUT", me.api("team/news"))).status, 200);
  assert.equal(await unread(viewer), 0);

  const [notice] = (await me.call("GET", me.api("team/notices"))).data.notices;
  await viewer.call("PUT", me.api("team/notices"), { id: notice.id });
  assert.equal(await unread(me), 1, "nobody else can mark yours");
  await me.call("PUT", me.api("team/notices"), { id: notice.id });
  assert.equal(await unread(me), 0);
  for (const path of ["team/notices", "team/news", "team/history", "team/settings", "team"]) assert.equal((await me.call("GET", me.page(path))).status, 200, path);

  assert.equal((await other.call("DELETE", other.api(`team/news/${data.id}`))).status, 404);
  assert.equal((await viewer.call("DELETE", me.api(`team/news/${data.id}`))).status, 403);
  assert.equal((await me.call("DELETE", me.api(`team/news/${data.id}`))).status, 200);
  assert.equal((await viewer.call("GET", me.api("team/notices"))).data.total, 0);
});

test("history can be filtered", async () => {
  const me = await workspace();
  const booker = await addPerson(me, "booker", "Bo Booker");
  await me.call("PUT", me.api(`team/members/${booker.id}`), { role: "viewer" });
  const lines = async (query = "") => (await me.call("GET", me.api(`team/history${query}`))).data;
  const everything = await lines();
  assert.deepEqual(everything.lines.map((l) => l.action).sort(), ["changed a role to viewer", "invited a booker", "joined as a booker"]);
  assert.equal((await lines(`?person=${booker.id}`)).total, 1);
  assert.equal((await lines("?action=invited+a+booker")).total, 1);
  assert.equal((await lines("?words=bo+BOOKER")).total, 2);
  assert.equal((await lines("?words=%25")).total, 0);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
  assert.equal((await lines(`?from=${today}&to=${today}`)).total, 3);
  assert.equal((await lines("?to=2020-01-01")).total, 0);
  assert.equal((await lines("?from=nonsense&page=-1")).total, 3);
  assert.equal((await lines("?page=2")).lines.length, 0);
});

test("settings and a new address", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const good = { name: "New name", currency: "EUR", timezone: "Europe/Paris" };
  for (const part of [{ name: "" }, { name: "x".repeat(81) }, { currency: "JPY" }, { timezone: "Mars/Base" }]) assert.equal((await me.call("PUT", me.api("team/settings"), { ...good, ...part })).status, 400);
  assert.equal((await me.call("PUT", me.api("team/settings"), good)).status, 200);
  const [saved] = (await me.call("GET", "/api/studio/workspaces")).data.workspaces;
  assert.deepEqual([saved.name, saved.currency, saved.timezone], ["New name", "EUR", "Europe/Paris"]);

  const move = (handle) => me.call("PUT", me.api("team/settings/address"), { handle });
  assert.equal((await move("a b")).status, 400);
  for (const handle of ["admin", "account", other.handle, me.handle]) assert.equal((await move(handle)).status, 409, handle);
  const next = `${me.handle}-new`;
  assert.deepEqual((await move(next)).data, { handle: next });
  assert.equal((await me.call("GET", me.page())).status, 404);
  assert.equal((await me.call("GET", `/studio/${next}/team/settings`)).status, 200);
});

test("deleting a workspace", async () => {
  const me = await workspace();
  const booker = await addPerson(me, "booker");
  const remove = (body) => me.call("DELETE", me.api("team/settings"), body);
  assert.equal((await remove({ handle: "wrong", password })).status, 400);
  assert.equal((await remove({ handle: me.handle, password: "wrong" })).status, 403);
  assert.equal((await booker.call("DELETE", me.api("team/settings"), { handle: me.handle, password })).status, 403);
  assert.equal((await remove({ handle: me.handle, password })).status, 200);
  assert.equal((await me.call("GET", me.page())).status, 404);
  assert.deepEqual((await booker.call("GET", "/api/studio/workspaces")).data.workspaces, []);
  assert.equal((await visitor()("GET", booker.link)).status, 404, "their invite ends with it");
});
