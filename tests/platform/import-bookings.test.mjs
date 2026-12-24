import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { sql } from "./clients-db.mjs";
import { workspace } from "./helper.mjs";
import { addPerson } from "./team-steps.mjs";

const send = async (me, body, status = 200, call = me.call) => {
  const answer = await call("POST", me.api("bookings/import"), body);
  assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 400));
  return answer.data;
};
/** A workspace with a client, two models and an archived one. */
async function agency() {
  const me = await workspace();
  const org = sql("SELECT id FROM orgs WHERE handle = ?", me.handle)[0].id;
  const model = (name, status = "active") => { const id = randomUUID(); sql("INSERT INTO models (id, org_id, name, status, created_at, updated_at) VALUES (?, ?, ?, ?, 0, 0)", id, org, name, status); return id; };
  const client = randomUUID();
  sql("INSERT INTO clients (id, org_id, name, created_at, updated_at) VALUES (?, ?, 'Acme', 0, 0)", client, org);
  return { ...me, org, client, model, ada: model("Ada"), bea: model("Bea"), old: model("Old One", "archived"), jobs: () => sql("SELECT * FROM jobs WHERE org_id = ? ORDER BY title", org) };
}
const top = "Booking,Status,First day,Last day,Client,Models,Location,Call time,Fee,Private notes";

test("bookings come in with their client, models, details and fee", async () => {
  const me = await agency();
  const file = [top, "Shoot,Confirmed,2031-04-30,2031-05-01,acme,ADA,Studio 1,9:30,250.50,Bring shoes", 'Idea,,,,,"Ada, Bea",,,,'].join("\n");
  const preview = await send(me, { file, columns: [] });
  assert.deepEqual(preview.rows.map((row) => [row.name, row.problems]), [["Shoot", []], ["Idea", []]]);
  assert.equal(me.jobs().length, 0, "the preview saves nothing");
  assert.deepEqual(await send(me, { file, save: true }, 201), { added: 2, left: 0 });
  const [idea, shoot] = me.jobs();
  assert.deepEqual([shoot.status, shoot.starts_on, shoot.ends_on, shoot.client_id], ["confirmed", "2031-04-30", "2031-05-01", me.client]);
  assert.deepEqual([idea.status, idea.starts_on], ["enquiry", null]);
  assert.deepEqual(sql("SELECT model_id, fee FROM job_models WHERE job_id = ?", shoot.id).map((r) => ({ ...r })), [{ model_id: me.ada, fee: 25_050 }]);
  assert.equal(sql("SELECT count(*) AS n FROM job_models WHERE job_id = ?", idea.id)[0].n, 2);
  assert.deepEqual({ ...sql("SELECT location, call_time, notes FROM booking_details WHERE job_id = ?", shoot.id)[0] }, { location: "Studio 1", call_time: "09:30", notes: "Bring shoes" });
  assert.equal(sql("SELECT count(*) AS n FROM booking_history WHERE job_id = ? AND action = 'Imported from a spreadsheet'", shoot.id)[0].n, 1);
  assert.equal((await me.call("GET", me.page(`bookings/${shoot.id}`))).status, 200);
  await send(me, { file, save: true }, 400);
  assert.equal(me.jobs().length, 2, "the same file twice adds nothing");
});

test("each kind of mistake is explained on its own line", async () => {
  const me = await agency();
  const wrong = [
    ["Option,Option,2031-01-01,,,Ada,,,,", /order matters/], ["Odd,Maybe,,,,,,,,", /isn’t a status/], ["Nobody,,,,Nope,,,,,", /no client called Nope/], ["Nobody,,,,,Zed,,,,", /no model called Zed/],
    ["Gone,Confirmed,2031-01-01,,,Old One,,,,", /archived/], ["Bare,Confirmed,,,,,,,,", /needs a first day and a model/], ["Later,Done,2031-01-01,2031-01-02,,Ada,,,,", /can’t be done before/],
    ["Fee,,,,,,,,20,", /fee needs a model/], ['Fee,,,,,"Ada, Bea",,,20,', /several models/], ["Fee,,,,,Ada,,,lots,", /fee can’t be read/], [",,,,,,,,,x", /./], ["Back,,2031-02-02,2031-02-01,,,,,,", /./],
  ];
  const { rows } = await send(me, { file: [top, ...wrong.map(([line]) => line)].join("\n") });
  wrong.forEach(([line, problem], i) => { assert.match(rows[i].problems.join(" "), problem, line); assert.equal(rows[i].line, i + 2); });
  await send(me, { file: [top, wrong[0][0]].join("\n"), save: true }, 400);
  me.model("Ada");
  assert.match((await send(me, { file: "Booking,Models\nX,Ada" })).rows[0].problems[0], /2 models called Ada/, "two with one name aren't guessed between");
});

test("duplicates and double bookings are caught, in the file and in the diary", async () => {
  const me = await agency();
  await send(me, { file: `${top}\nShoot,Confirmed,2031-03-01,2031-03-03,,Ada,,,,`, save: true }, 201);
  const { rows } = await send(me, { file: [top, "SHOOT,,2031-03-01,,,,,,,", "Clash,Confirmed,2031-03-03,,,Ada,,,,", "Fine,Confirmed,2031-03-04,,,Ada,,,,", "Second,Confirmed,2031-03-04,,,Ada,,,,"].join("\n") });
  assert.ok(rows[0].like && !rows[0].problems.length);
  assert.match(rows[1].problems[0], /Ada is already confirmed for “Shoot”/);
  assert.deepEqual(rows[2].problems, []);
  assert.match(rows[3].problems[0], /“Fine”/);
});

test("files sent at once can't confirm one model twice, and a refused file adds nothing", async () => {
  const me = await agency();
  const names = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const file = (name) => [top, `${name},Confirmed,2031-06-01,,,Ada,,,,`, `${name} extra,,,,,,,,,`].join("\n");
  const answers = await Promise.all(names.map((name) => me.call("POST", me.api("bookings/import"), { file: file(name), save: true })));
  const titles = me.jobs().map((job) => job.title);
  assert.equal(titles.filter((title) => !title.endsWith("extra")).length, 1, "one confirmed booking, whoever was first");
  // Whoever checked after the first was saved leaves one row out. Whoever checked before it is refused as a whole.
  answers.forEach(({ status, data }, i) => {
    assert.ok(status === 201 || status === 409, JSON.stringify(data));
    assert.equal(titles.filter((title) => title.startsWith(names[i])).length, status === 201 ? data.added : 0, names[i]);
  });
});

test("only people who can write import, only their own workspace's names are found, and fees need money", async () => {
  const [me, other] = [await agency(), await agency()];
  other.model("Secret Person");
  const file = `${top}\nX,,,,,Secret Person,,,,`;
  assert.match((await send(me, { file })).rows[0].problems[0], /no model called Secret Person/);
  await send(me, { file, save: true }, 404, other.call);
  const [viewer, booker] = [await addPerson(me, "viewer"), await addPerson(me, "booker")];
  await send(me, { file }, 403, viewer.call);
  assert.equal((await viewer.call("GET", me.page("bookings/import"))).status, 404);
  assert.ok(!(await viewer.call("GET", me.page("bookings"))).data.includes("bookings/import"));
  const page = (await booker.call("GET", me.page("bookings/import"))).data;
  assert.ok(page.includes("Nobody is told") && !/\bfee\b/i.test(page));
  const paid = `${top}\nPaid,,,,,Ada,,,99,`;
  const preview = await send(me, { file: paid }, 200, booker.call);
  assert.ok(preview.noMoney && !preview.choices.some(([key]) => key === "fee"));
  await send(me, { file: paid, save: true }, 201, booker.call);
  assert.equal(sql("SELECT w.fee FROM job_models w JOIN jobs j ON j.id = w.job_id WHERE j.org_id = ? AND j.title = 'Paid'", me.org)[0].fee, 0);
});

test("our own export comes back in, and no formula runs on the way", async () => {
  const [me, other] = [await agency(), await agency()];
  await send(me, { file: `${top}\n"=HYPERLINK(""http://evil.test"")",Confirmed,2031-07-01,2031-07-02,Acme,Ada,+44 Road,,120,`, save: true }, 201);
  const file = (await me.call("GET", me.api("bookings/export"))).data;
  assert.ok(file.includes(`"'=HYPERLINK(""http://evil.test"")"`));
  assert.deepEqual(await send(other, { file, columns: [], save: true }, 201), { added: 1, left: 0 });
  const [job] = other.jobs();
  assert.deepEqual([job.title, job.status, job.starts_on, job.client_id], ['=HYPERLINK("http://evil.test")', "confirmed", "2031-07-01", other.client]);
  assert.deepEqual(sql("SELECT model_id, fee FROM job_models WHERE job_id = ?", job.id).map((r) => ({ ...r })), [{ model_id: other.ada, fee: 12_000 }]);
});

test("a full file goes in at once", async () => {
  const me = await agency();
  const file = `${top}\n${Array.from({ length: 1000 }, (_, i) => `Job ${i},Done,${2000 + Math.floor(i / 300)}-${String(1 + (Math.floor(i / 28) % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")},,Acme,,,,,${"n".repeat(200)}`).join("\n")}`;
  const { rows } = await send(me, { file });
  assert.ok(rows.every((row) => /needs a first day and a model/.test(row.problems[0])));
  const good = file.replaceAll(",Done,", ",Enquiry,").replaceAll(",Acme,,", ",Acme,Bea,");
  assert.equal((await send(me, { file: good, save: true }, 201)).added, 1000);
});
