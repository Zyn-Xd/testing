// The studio's front page and the faces beside names: real work, real answers, and nothing from another workspace.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { addMember, addShared, openCasting, sql } from "./castings-data.mjs";
import { visitor, workspace } from "./helper.mjs";

const ok = (answer, status = 200) => { assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300)); return answer.data; };
const day = (by) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(Date.now() + by * 86_400_000);
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

async function addPhoto(me, model) {
  const form = new FormData();
  form.set("book", "portfolio");
  form.set("big", new Blob([jpeg]), "a.jpg");
  form.set("small", new Blob([jpeg]), "b.jpg");
  return ok(await me.call("POST", me.api(`models/${model}/photos`), form), 201).id;
}
/** A booking put straight in, with a fee nobody should see here. */
function addJob(me, title, status, from, to, ...models) {
  const id = randomUUID();
  sql("INSERT INTO jobs (id, org_id, title, status, starts_on, ends_on, created_at, updated_at) SELECT ?, id, ?, ?, ?, ?, 1, 1 FROM orgs WHERE handle = ?", id, title, status, from, to, me.handle);
  for (const model of models) sql("INSERT INTO job_models (job_id, model_id, org_id, fee) SELECT ?, ?, id, 98765 FROM orgs WHERE handle = ?", id, model, me.handle);
  return id;
}
async function answered(me, title, model, body) {
  const { id } = ok(await me.call("POST", me.api("castings/packages"), { title, intro: "", client_id: null, casting_id: null, models: [{ model_id: model, note: "" }] }), 201);
  const { path } = ok(await me.call("POST", me.api(`castings/packages/${id}/links`), { name: `Link for ${title}`, days: 7 }), 201);
  ok(await visitor()("PUT", `/api${path}`, { model_id: model, answer: null, comment: "", ...body }));
  return id;
}
const home = async (me) => ok(await me.call("GET", me.page())).replaceAll("<!-- -->", "");
/** One card on the page, from its heading to its end. */
const card = (html, title) => { const at = html.indexOf(`>${title}</h2>`); assert.ok(at > 0, title); return html.slice(at, html.indexOf("</section>", at)); };

test("the home page shows who is working, what's next and what clients said, for this workspace only", async () => {
  const [me, other] = [await workspace(), await workspace()];
  const [ada, bea, zed] = [addShared("models", me.handle, "Ada Face"), addShared("models", me.handle, "Bea Plain"), addShared("models", other.handle, "Zed Elsewhere")];
  const [photo, hidden] = [await addPhoto(me, ada), await addPhoto(other, zed)];
  addJob(me, "Job on now", "confirmed", day(-1), day(1), ada, bea);
  addJob(me, "Job far ahead", "confirmed", day(40), null, bea);
  addJob(me, "Job finished", "confirmed", day(-5), day(-4), ada);
  addJob(me, "Job on hold", "option", day(0), null, ada);
  addJob(other, "Job elsewhere", "confirmed", day(0), null, zed);
  const pack = await answered(me, "Coats", ada, { answer: "yes", comment: "Love the walk" });
  await answered(me, "Empty", bea, {});
  await answered(other, "Secret pack", zed, { answer: "no", comment: "Secret words" });

  const html = await home(me);
  const working = card(html, "Working today");
  for (const shown of ["Job on now", "Day 2 of 3", "Ada Face", "Bea Plain", ">BP<", `photos/${photo}?size=small`, "Next up", "Job far ahead"]) assert.ok(working.includes(shown), shown);
  for (const absent of ["Job finished", "Job on hold"]) assert.equal(working.includes(absent), false, absent);
  const said = card(html, "Latest from clients");
  for (const shown of ["Ada Face", ">Yes<", "Love the walk", "Link for Coats", me.page(`castings/packages/${pack}`)]) assert.ok(said.includes(shown), shown);
  assert.equal(said.includes("Link for Empty"), false, "an answer taken back isn't news");
  for (const secret of ["Zed", "Job elsewhere", "Secret", hidden, "98765", "987.65"]) assert.equal(html.includes(secret), false, secret);

  // A viewer sees the same news, without ways to change things.
  const viewer = await workspace();
  addMember(me.handle, viewer.email, "viewer");
  const seen = ok(await viewer.call("GET", me.page()));
  assert.ok(seen.includes("Job on now") && !seen.includes(me.page("bookings/new")) && !seen.includes("987.65"));
});

test("a day off shows the next job, and a workspace with nothing on says what to do", async () => {
  const me = await workspace();
  const ada = addShared("models", me.handle, "Ada Face");
  const quiet = await home(me);
  assert.ok(card(quiet, "Working today").includes("Confirm a booking"));
  assert.ok(card(quiet, "Latest from clients").includes("Share a package"));
  addJob(me, "Soon enough", "confirmed", day(3), null, ada);
  const next = card(await home(me), "Next up");
  assert.ok(next.includes("Nobody is working today") && next.includes("Soon enough") && next.includes("Ada Face"));
});

test("bookings, castings and packages show the faces of this workspace only", async () => {
  const [me, other] = [await workspace(), await workspace()];
  const [ada, zed] = [addShared("models", me.handle, "Ada Face"), addShared("models", other.handle, "Zed Elsewhere")];
  const [photo, hidden] = [await addPhoto(me, ada), await addPhoto(other, zed)];
  // A stray row pointing at someone else's model must not bring their name or face along.
  const job = addJob(me, "On the board", "confirmed", day(0), null, ada, zed);
  const casting = await openCasting(me, [ada]);
  for (const page of ["bookings", "bookings/board", `bookings/calendar?view=week&day=${day(0)}`, `bookings/${job}`, `castings/${casting.id}`, `castings/packages/new?casting=${casting.id}`]) {
    const html = ok(await me.call("GET", me.page(page)));
    assert.ok(html.includes(`photos/${photo}?size=small`), page);
    assert.equal(html.includes(hidden), false, page);
  }
});

test("home asks for recovery codes until there are some", async () => {
  const me = await workspace();
  const asks = async () => (await me.call("GET", me.page())).data.includes("You have no recovery codes");
  assert.equal(await asks(), true);
  assert.ok((await me.call("POST", "/api/studio/account/codes", { password: me.password })).data.codes.length);
  assert.equal(await asks(), false);
});
