import assert from "node:assert/strict";
import { test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { account } from "./me-helper.mjs";

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const photo = (rest = {}, bytes = jpeg) => {
  const form = new FormData();
  for (const [key, value] of Object.entries({ note: "New hair", last: "yes", ...rest })) form.set(key, value);
  form.set("big", new Blob([bytes]), "a.jpg");
  form.set("small", new Blob([bytes]), "b.jpg");
  return form;
};
const profile = async (me, id) => (await me.send(200, "GET", `models/${id}`)).model;
const updateOf = (model, kind) => sql("SELECT id FROM model_updates WHERE model_id = ? AND kind = ?", model, kind)[0]?.id;

test("a photo a model sends is private until the agency puts it in a book", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const [mine, beas] = [await account(me, ada), await account(me, bea)];
  const { id } = await mine.send(201, "POST", "photos", photo());
  await mine.send(400, "POST", "photos", photo({}, Buffer.from("not a photo")));
  assert.ok((await mine.page("profile")).includes("Waiting for an answer"));
  assert.equal((await mine.call("GET", `/api/studio/me/${ada}/photos/${id}`)).headers.get("content-type"), "image/jpeg");
  await beas.send(404, "GET", `photos/${id}`);
  await beas.send(404, "DELETE", `photos/${id}`);
  await expect(401, visitor(), "GET", `/api/studio/me/${ada}/photos/${id}`);

  const [viewer, booker, other] = [await me.person("viewer"), await me.person("booker"), await agency()];
  await me.send(200, "GET", `models/updates/photos/${id}`, undefined, booker);
  await me.send(403, "GET", `models/updates/photos/${id}`, undefined, viewer);
  await other.send(404, "GET", `models/updates/photos/${id}`);
  await other.send(404, "PUT", `models/updates/photos/${id}`, { answer: "yes", book: "portfolio" });
  assert.equal((await profile(me, ada)).photos.length, 0);
  const list = await expect(200, booker, "GET", me.page("models/updates"));
  assert.ok(list.includes("New hair") && list.includes("Add to portfolio"));
  assert.ok((await expect(200, booker, "GET", me.page("todo"))).includes("1 thing to look at"));

  await me.send(400, "PUT", `models/updates/photos/${id}`, { answer: "yes", book: "cover" });
  const both = await Promise.all([1, 2].map(() => me.call("PUT", me.api(`models/updates/photos/${id}`), { answer: "yes", book: "digitals" })));
  assert.equal(both.filter((answer) => answer.status === 200).length, 1);
  assert.deepEqual((await profile(me, ada)).photos.map((one) => [one.id, one.book]), [[id, "digitals"]]);
  await me.send(200, "GET", `models/${ada}/photos/${id}`);
  await mine.send(200, "GET", `photos/${id}`);
  await mine.send(404, "DELETE", `photos/${id}`);
  assert.ok((await mine.page()).includes("Your agency added a photo you sent"));

  const { id: second } = await mine.send(201, "POST", "photos", photo());
  await me.send(200, "PUT", `models/updates/photos/${second}`, { answer: "no", reply: "Too dark" });
  await mine.send(404, "GET", `photos/${second}`);
  assert.ok((await mine.page()).includes("didn’t use a photo you sent: Too dark"));
});

test("a full book turns a photo away and keeps it waiting", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const mine = await account(me, ada);
  sql("INSERT INTO model_photos (id, org_id, model_id, book, position, created_at) SELECT 'f' || value || ?1, m.org_id, m.id, 'portfolio', value, 1 FROM models m, json_each(?2) WHERE m.id = ?1", ada, JSON.stringify([...Array(30).keys()]));
  const { id } = await mine.send(201, "POST", "photos", photo());
  await me.send(409, "PUT", `models/updates/photos/${id}`, { answer: "yes", book: "portfolio" });
  await mine.send(200, "GET", `photos/${id}`);
  await me.send(200, "PUT", `models/updates/photos/${id}`, { answer: "yes", book: "digitals" });
});

test("details change only when the agency says yes, and only the ones asked for", async () => {
  const me = await agency();
  const { id: ada } = await me.send(201, "POST", "models", { name: "Ada", email: "old@example.com", phone: "0700", city: "Leeds", languages: "French", notes: "Private words" });
  const mine = await account(me, ada);
  const page = await mine.page("profile");
  assert.ok(page.includes("Leeds") && !page.includes("Private words"));
  const same = { email: "old@example.com", phone: "0700", city: "Leeds", languages: "French", pronouns: "" };
  await mine.send(400, "PUT", "details", same);
  await mine.send(200, "PUT", "details", { ...same, city: "Paris", phone: "", name: "Someone else", bornOn: "1990-01-01" });
  assert.equal((await profile(me, ada)).city, "Leeds");
  const first = updateOf(ada, "details");
  await mine.send(200, "PUT", "details", { ...same, city: "Milan", phone: "" });
  const other = await agency();
  await me.send(404, "PUT", `models/updates/${first}`, { answer: "yes" }); // They changed it, so the agency has to look again.
  await other.send(404, "PUT", `models/updates/${updateOf(ada, "details")}`, { answer: "yes" });
  // The agency changes something else meanwhile. Saying yes doesn't undo that.
  sql("UPDATE model_details SET languages = 'French, Italian' WHERE model_id = ?", ada);
  await me.send(200, "PUT", `models/updates/${updateOf(ada, "details")}`, { answer: "yes" });
  const now = await profile(me, ada);
  assert.deepEqual([now.name, now.city, now.languages, now.private.phone, now.private.email, now.private.bornOn, now.private.notes], ["Ada", "Milan", "French, Italian", "", "old@example.com", null, "Private words"]);
  assert.ok((await mine.page()).includes("Your agency saved your new details"));
});

test("measurements a model sends show beside the old ones, and join the history", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const mine = await account(me, ada);
  const set = { takenOn: "2026-01-02", height: 178, chest: 84, waist: 61.5, hips: null, inseam: null, shoe: 40, hair: "Copper", eyes: "" };
  await me.send(200, "PUT", `models/${ada}/measurements`, set);
  await mine.send(400, "PUT", "measurements", { ...set, height: 17 });
  await mine.send(400, "PUT", "measurements", { ...set, takenOn: "2999-01-01" });
  await mine.send(200, "PUT", "measurements", { ...set, takenOn: "2026-03-04", waist: 63 });
  const page = await expect(200, me.call, "GET", me.page("models/updates"));
  assert.ok(page.includes("61.5") && page.includes("63") && page.includes("4 Mar 2026") && page.includes("2 Jan 2026") && !page.includes("Copper"), "only what differs");
  await me.send(200, "PUT", `models/updates/${updateOf(ada, "measurements")}`, { answer: "yes" });
  assert.deepEqual((await profile(me, ada)).measurements, [{ ...set, takenOn: "2026-03-04", waist: 63 }, set]);
  await mine.send(200, "PUT", "measurements", { ...set, takenOn: "2026-03-05" });
  await mine.send(200, "DELETE", "measurements");
  await mine.send(409, "DELETE", "measurements");
  assert.equal((await profile(me, ada)).measurements.length, 2);
});
