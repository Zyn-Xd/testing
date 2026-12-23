import assert from "node:assert/strict";
import { test } from "node:test";
import { addMember, addShared, brief, openCasting, sql } from "./castings-data.mjs";
import { workspace } from "./helper.mjs";

const is = (answer, status) => assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
const person = (detail, model) => detail.people.find((p) => p.model_id === model);

test("a brief is saved, changed and deleted", async () => {
  const me = await workspace();
  const client = addShared("clients", me.handle, "Client A", "secret@client.example");
  const made = await me.call("POST", me.api("castings"), brief({ client_id: client }));
  is(made, 201);
  const at = me.api(`castings/${made.data.id}`);
  const first = (await me.call("GET", at)).data;
  assert.deepEqual([first.casting.status, first.casting.client_name, first.roles.map((r) => r.name)], ["draft", "Client A", ["Lead", "Extra"]]);
  assert.equal(JSON.stringify(first).includes("secret@"), false);
  // The second role moves up and changes, the first goes, a new one arrives.
  is(await me.call("PUT", at, brief({ title: "New name", roles: [{ ...first.roles[1], wanted: 4 }, { name: "Dancer", wanted: 1, needs: "" }] })), 200);
  const second = (await me.call("GET", at)).data;
  assert.deepEqual([second.casting.title, second.casting.client_name, second.roles.map((r) => [r.name, r.wanted])], ["New name", null, [["Extra", 4], ["Dancer", 1]]]);
  assert.equal(second.roles[0].id, first.roles[1].id);
  is(await me.call("DELETE", at), 200);
  is(await me.call("GET", at), 404);
});

test("bad briefs are refused", async () => {
  const me = await workspace();
  const refused = async (part, status = 400) => is(await me.call("POST", me.api("castings"), brief(part)), status);
  await refused({ title: " " });
  await refused({ shoot_from: "2027-02-30" });
  await refused({ shoot_from: "2027-03-05" });
  await refused({ shoot_from: "" });
  await refused({ roles: [{ name: "Lead", wanted: 0, needs: "" }] });
  await refused({ roles: Array(21).fill({ name: "Lead", wanted: 1, needs: "" }) });
  await refused({ client_id: "nope" }, 404);
});

test("the list has filters and pages", async () => {
  const me = await workspace();
  const client = addShared("clients", me.handle, "Client A");
  await Promise.all(Array.from({ length: 21 }, (_, i) => me.call("POST", me.api("castings"), brief({ title: `Bulk job ${i}` }))));
  await openCasting(me, [], { title: "100% wool", client_id: client });
  const rows = async (query) => {
    const page = await me.call("GET", me.page(`castings?${query}`));
    is(page, 200);
    return new Set(page.data.match(/castings\/[0-9a-f]{8}-[0-9a-f-]{27}/g)).size;
  };
  assert.deepEqual([await rows(""), await rows("page=2"), await rows("status=open"), await rows("status=draft&page=2"), await rows(`client=${client}`), await rows("search=100%25"), await rows("search=BULK"), await rows("search=zzz"), await rows("status=x&page=-4")], [20, 2, 1, 1, 1, 1, 20, 0, 20]);
});

test("people move through the stages, and places can't be overfilled", async () => {
  const me = await workspace();
  const [a, b] = ["Ada", "Bea"].map((name) => addShared("models", me.handle, name, `${name}@private.example`));
  const { at, get } = await openCasting(me, [a, b]);
  const start = await get();
  assert.equal(JSON.stringify(start).includes("@private"), false);
  const [ada, bea] = [person(start, a), person(start, b)];
  const move = (who, stage) => me.call("PUT", `${at}/people/${who.id}`, { stage });
  is(await move(ada, "chosen"), 409);
  is(await move(ada, "nonsense"), 400);
  for (const who of [ada, bea]) for (const stage of ["sent", "shortlisted"]) is(await move(who, stage), 200);
  // Both at once, for one place.
  assert.deepEqual((await Promise.all([move(ada, "chosen"), move(bea, "chosen")])).map((r) => r.status).sort(), [200, 409]);
  const now = await get();
  assert.equal(now.people.filter((p) => p.stage === "chosen").length, 1);
  is(await me.call("PUT", at, brief({ roles: [now.roles[1]] })), 409);
  assert.equal((await get()).roles.length, 2);
  // Putting the same people forward again changes nothing.
  const again = await me.call("POST", `${at}/people`, { role_id: now.roles[0].id, model_ids: [a, b, a] });
  assert.deepEqual([again.status, again.data.added], [201, 0]);
  is(await me.call("PUT", `${at}/status`, { status: "closed" }), 200);
  is(await move(bea, "callback"), 409);
  is(await me.call("DELETE", `${at}/people/${bea.id}`), 409);
  is(await me.call("PUT", `${at}/status`, { status: "open" }), 200);
  is(await me.call("DELETE", `${at}/people/${bea.id}`), 200);
});

test("a role can't want fewer than are chosen, and drafts stay in the office", async () => {
  const me = await workspace();
  const models = ["Ada", "Bea"].map((name) => addShared("models", me.handle, name));
  const draft = (await me.call("POST", me.api("castings"), brief({ roles: [] }))).data.id;
  is(await me.call("PUT", me.api(`castings/${draft}/status`), { status: "open" }), 409);
  const { at, get } = await openCasting(me, models, { roles: [{ name: "Lead", wanted: 2, needs: "" }] });
  for (const { id } of (await get()).people) for (const stage of ["sent", "chosen"]) is(await me.call("PUT", `${at}/people/${id}`, { stage }), 200);
  const { roles } = await get();
  is(await me.call("PUT", at, brief({ title: "Not saved", roles: [{ ...roles[0], wanted: 1 }] })), 409);
  assert.equal((await get()).casting.title, "Spring campaign");
});

test("appointments can't be double-booked", async () => {
  const me = await workspace();
  const [a, b] = ["Ada", "Bea"].map((name) => addShared("models", me.handle, name));
  const one = await openCasting(me, [a, b]);
  const two = await openCasting(me, [a]);
  const times = { day: "2027-02-10", starts: "10:00", length: 30, count: 3, place: "Studio 1" };
  is(await me.call("POST", `${one.at}/slots`, times), 201);
  is(await me.call("POST", `${one.at}/slots`, { ...times, starts: "09:45", count: 1 }), 409);
  is(await me.call("POST", `${one.at}/slots`, { ...times, starts: "23:45" }), 400);
  is(await me.call("POST", `${two.at}/slots`, { ...times, starts: "10:15", length: 60, count: 1 }), 201);
  const [first, second] = [await one.get(), await two.get()];
  assert.equal(first.slots.length, 3);
  const [ada, bea] = [person(first, a), person(first, b)];
  const fill = (casting, slot, who) => me.call("PUT", `${casting.at}/slots/${slot.id}`, { person_id: who });
  assert.deepEqual((await Promise.all([fill(one, first.slots[0], ada.id), fill(one, first.slots[0], bea.id)])).map((r) => r.status).sort(), [200, 409]);
  is(await fill(one, first.slots[0], null), 200);
  // Ada at 10:00 here and 10:15 for the other casting, both at once.
  assert.deepEqual((await Promise.all([fill(one, first.slots[0], ada.id), fill(two, second.slots[0], person(second, a).id)])).map((r) => r.status).sort(), [200, 409]);
  is(await fill(one, first.slots[2], person(second, a).id), 404);
  is(await fill(one, first.slots[2], bea.id), 200);
  // Taking someone off frees their time.
  is(await me.call("DELETE", `${one.at}/people/${bea.id}`), 200);
  assert.equal((await one.get()).slots[2].person_id, null);
  is(await me.call("DELETE", `${one.at}/slots/${first.slots[1].id}`), 200);
  assert.equal((await one.get()).slots.length, 2);
});

test("chosen people become one booking, once", async () => {
  const me = await workspace();
  const client = addShared("clients", me.handle, "Client A");
  const [a, b] = ["Ada", "Bea"].map((name) => addShared("models", me.handle, name));
  const { id, at, get } = await openCasting(me, [a, b], { client_id: client });
  is(await me.call("POST", `${at}/booking`, {}), 409);
  const { roles } = await get();
  is(await me.call("POST", `${at}/people`, { role_id: roles[1].id, model_ids: [a] }), 201);
  // Ada is chosen for both roles; Bea isn't chosen.
  for (const p of (await get()).people.filter((p) => p.model_id === a)) for (const stage of ["sent", "chosen"]) is(await me.call("PUT", `${at}/people/${p.id}`, { stage }), 200);
  const tries = await Promise.all([1, 2, 3].map(() => me.call("POST", `${at}/booking`, {})));
  assert.deepEqual(tries.map((r) => r.status).sort(), [201, 409, 409]);
  const jobs = sql("SELECT j.* FROM jobs j JOIN orgs o ON o.id = j.org_id WHERE o.handle = ?", me.handle);
  assert.deepEqual(jobs.map((j) => [j.title, j.status, j.client_id, j.starts_on, j.ends_on]), [["Spring campaign", "enquiry", client, "2027-03-01", "2027-03-02"]]);
  assert.deepEqual(sql("SELECT model_id, fee FROM job_models WHERE job_id = ?", jobs[0].id).map((r) => ({ ...r })), [{ model_id: a, fee: 0 }]);
  const after = (await get()).casting;
  assert.deepEqual([after.status, after.job_id], ["closed", jobs[0].id]);
  is(await me.call("PUT", `${at}/status`, { status: "open" }), 409);
  assert.equal(sql("SELECT count(*) AS n FROM activity WHERE action = 'Made a booking from a casting' AND subject_id = ?", jobs[0].id)[0].n, 1);
  assert.equal((await me.call("GET", me.page(`castings/${id}`))).status, 200);
});

test("notes belong to whoever wrote them", async () => {
  const [me, booker, viewer] = await Promise.all([workspace(), workspace(), workspace()]);
  addMember(me.handle, booker.email, "booker");
  addMember(me.handle, viewer.email, "viewer");
  const { id, at, get } = await openCasting(me, [addShared("models", me.handle, "Ada")]);
  const mine = (await me.call("POST", `${at}/notes`, { body: "Great walk", person_id: (await get()).people[0].id })).data.id;
  const theirs = (await booker.call("POST", `${at}/notes`, { body: "Call on Monday", person_id: null })).data.id;
  assert.deepEqual((await get()).notes.map((n) => n.person_name).sort(), ["Ada", null]);
  is(await booker.call("DELETE", `${at}/notes/${mine}`), 403);
  is(await booker.call("DELETE", `${at}/notes/${theirs}`), 200);
  is(await me.call("DELETE", `${at}/notes/${mine}`), 200);
  is(await viewer.call("GET", at), 200);
  is(await viewer.call("POST", `${at}/notes`, { body: "x" }), 403);
  is(await viewer.call("DELETE", at), 403);
  is(await viewer.call("POST", `${at}/booking`, {}), 403);
  is(await viewer.call("GET", `/studio/${me.handle}/castings/new`), 404);
  const page = await viewer.call("GET", `/studio/${me.handle}/castings/${id}`);
  assert.deepEqual([page.status, page.data.includes("Delete casting")], [200, false]);
});

test("another workspace can't see or touch a casting", async () => {
  const [me, other] = await Promise.all([workspace(), workspace()]);
  const [mine, theirs] = [me, other].map((who) => addShared("models", who.handle, "Ada"));
  const theirClient = addShared("clients", other.handle, "Theirs");
  const { id, at, get } = await openCasting(me, [mine]);
  is(await me.call("POST", `${at}/slots`, { day: "2027-02-10", starts: "10:00", length: 30, count: 1, place: "" }), 201);
  is(await me.call("POST", `${at}/notes`, { body: "Mine", person_id: null }), 201);
  const mineNow = await get();
  const own = other.api(`castings/${id}`); // Their own workspace, my casting's id.
  for (const [method, path, body] of [
    ["GET", ""], ["PUT", "", brief()], ["DELETE", ""], ["PUT", "/status", { status: "closed" }], ["POST", "/booking", {}],
    ["POST", "/people", { role_id: mineNow.roles[0].id, model_ids: [theirs] }], ["PUT", `/people/${mineNow.people[0].id}`, { stage: "sent" }], ["DELETE", `/people/${mineNow.people[0].id}`],
    ["POST", "/notes", { body: "x" }], ["DELETE", `/notes/${mineNow.notes[0].id}`],
    ["POST", "/slots", { day: "2027-02-10", starts: "12:00", length: 30, count: 1, place: "" }], ["PUT", `/slots/${mineNow.slots[0].id}`, { person_id: null }], ["DELETE", `/slots/${mineNow.slots[0].id}`],
  ]) for (const base of [own, at]) is(await other.call(method, base + path, body), 404);
  for (const path of [`castings/${id}`, `castings/${id}/edit`]) is(await other.call("GET", other.page(path)), 404);
  // Their records can't be pulled into my casting, nor my casting's parts into theirs.
  is(await me.call("PUT", at, brief({ client_id: theirClient })), 404);
  is(await me.call("POST", `${at}/people`, { role_id: mineNow.roles[1].id, model_ids: [mine, theirs] }), 404);
  const their = await openCasting(other, [theirs]);
  is(await other.call("PUT", their.at, brief({ roles: [mineNow.roles[0]] })), 404);
  is(await other.call("DELETE", `${their.at}/people/${mineNow.people[0].id}`), 404);
  assert.deepEqual(await get(), mineNow);
});
