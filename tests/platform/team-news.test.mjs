import assert from "node:assert/strict";
import { test } from "node:test";
import { workspace } from "./helper.mjs";
import { addPerson } from "./team-steps.mjs";

test("an announcement can be put right without telling everyone twice", async () => {
  const [me, other] = [await workspace(), await workspace()];
  const [reader, manager] = [await addPerson(me, "viewer"), await addPerson(me, "manager")];
  const { id } = (await me.call("POST", me.api("team/news"), { title: "Shut on Friday", body: "See you Monday." })).data;
  const change = async (status, body, call = me.call, from = me) => assert.equal((await call("PUT", from.api(`team/news/${id}`), body)).status, status);
  await change(403, { title: "No", body: "No" }, reader.call);
  await change(404, { title: "No", body: "No" }, other.call, other);
  await change(400, { title: "Shut on Thursday", body: "" });
  await change(200, { title: "Shut on Thursday", body: "See you Monday." }, manager.call);
  const { notices, unread } = (await reader.call("GET", me.api("team/notices"))).data;
  assert.deepEqual([notices.length, unread, notices[0].text], [1, 1, "Announcement: Shut on Thursday"]);
  const page = (await reader.call("GET", me.page("team/news"))).data;
  assert.ok(page.includes("Shut on Thursday") && page.includes(", changed ") && !page.includes("Friday"));
});
