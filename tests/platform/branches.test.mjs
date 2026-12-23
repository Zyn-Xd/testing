import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";

test("models and bookings can be kept by branch", async () => {
  const [me, other] = [await agency(), await agency()];
  const [booker, viewer] = [await me.person("booker"), await me.person("viewer")];
  const add = async (name, status = 201, call = me.call) => (await me.send(status, "POST", "team/branches", { name, address: "", phone: "" }, call)).id;
  const [paris, london] = [await add("Paris"), await add("London")];
  await add("paris", 409);
  await add("", 400);
  await add("Milan", 403, booker);
  const theirs = (await other.send(201, "POST", "team/branches", { name: "Secret" })).id;
  const [ada, bea, cy] = [await me.model("Ada"), await me.model("Bea"), await me.model("Cy")];
  const job = await me.booking({ title: "Coat shoot", starts_on: "2027-03-01" }, [ada]);
  const move = (status, body, call = booker) => me.send(status, "PUT", "team/branches/move", body, call);
  await move(200, { kind: "models", id: ada, branch: paris });
  await move(200, { kind: "jobs", id: job, branch: paris });
  await move(404, { kind: "models", id: ada, branch: theirs });
  await move(403, { kind: "models", id: ada, branch: london }, viewer);
  await move(404, { kind: "models", id: await other.model("Stranger"), branch: paris });
  assert.equal((await me.send(200, "PUT", "models/several", { action: "branch", branch: london, models: [bea] })).changed, 1);
  await me.send(404, "PUT", "models/several", { action: "branch", branch: theirs, models: [bea] });

  const found = async (branch) => (await me.send(200, "GET", `models?branch=${branch}`)).models.map((model) => model.name);
  assert.deepEqual([await found(paris), await found(london), await found("none"), (await found("")).length], [["Ada"], ["Bea"], ["Cy"], 3]);
  const jobs = async (branch) => (await me.send(200, "GET", `bookings?branch=${branch}`)).total;
  assert.deepEqual([await jobs(paris), await jobs(london), await jobs("none"), await jobs("")], [1, 0, 0, 1]);
  const page = async (path, call = me.call) => {
    const answer = await call("GET", me.page(path));
    assert.equal(answer.status, 200, path);
    return answer.data;
  };
  const free = await page(`bookings/free?branch=${paris}`);
  assert.ok(free.includes(ada) && !free.includes(bea));
  const copy = (await me.send(201, "POST", `bookings/${job}/copy`, { starts_on: "2027-04-01" })).id;
  assert.equal((await me.read(copy)).branch_id, paris, "a copy stays with the same office");
  for (const path of [`models/${ada}`, `bookings/${job}`, "models?several=1", "bookings", "team/branches"]) assert.ok((await page(path)).includes("Paris"), path);
  assert.ok((await page(`models/${ada}`, viewer)).includes("Paris"));
  assert.match(await page(`bookings/${job}`), /<dt[^>]*>Branch<\/dt><dd[^>]*>Paris<\/dd>/);

  await me.send(200, "PUT", `team/branches/${paris}`, { name: "Lyon", address: "1 Rue A", phone: "" });
  await me.send(409, "PUT", `team/branches/${paris}`, { name: "London" });
  await other.send(404, "DELETE", `team/branches/${paris}`);
  await me.send(200, "DELETE", `team/branches/${paris}`);
  assert.deepEqual([(await me.read(job)).branch_id, (await found("none")).sort()], [null, ["Ada", "Cy"]], "nothing is lost with a branch");
  assert.ok(cy);
});
