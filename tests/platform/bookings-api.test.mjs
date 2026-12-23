import assert from "node:assert/strict";
import { before, test } from "node:test";
import { workspace } from "./helper.mjs";
import { agency, expect } from "./bookings-helper.mjs";

let us;
let ada;
before(async () => {
  us = await agency();
  ada = await us.model("Ada");
});

test("add, read, change and delete", async () => {
  const client = await us.client("Acme");
  const id = await us.booking({ title: "Lookbook", client_id: client, starts_on: "2027-03-01", location: "Pier", call_time: "07:30", usage_media: "Web", notes: "Private" });
  const first = await us.read(id);
  assert.deepEqual([first.title, first.client, first.ends_on, first.location, first.status, first.history[0].action], ["Lookbook", "Acme", "2027-03-01", "Pier", "enquiry", "Added the booking"]);
  await us.send(200, "PUT", `bookings/${id}`, { ...first, location: "Studio", ends_on: "2027-03-02" });
  const second = await us.read(id);
  assert.deepEqual([second.location, second.ends_on, second.call_time], ["Studio", "2027-03-02", "07:30"]);
  assert.equal(second.history[0].detail, "Dates: 1 Mar 2027 → 1 Mar 2027 to 2 Mar 2027\nLocation: Pier → Studio");
  assert.equal(second.history[0].who, "Test Person");
  await us.send(200, "PUT", `bookings/${id}`, second);
  assert.equal((await us.read(id)).history.length, 2, "saving without a change adds nothing");
  await us.send(200, "DELETE", `bookings/${id}`);
  await us.send(404, "GET", `bookings/${id}`);
});

test("bad input is refused", async () => {
  for (const part of [{ title: "" }, { title: "x".repeat(121) }, { starts_on: "2027-02-30" }, { ends_on: "2027-03-01" }, { starts_on: "2027-03-02", ends_on: "2027-03-01" }, { starts_on: "2027-01-01", ends_on: "2027-03-02" }, { call_time: "25:00" }]) await us.send(400, "POST", "bookings", { title: "A", ...part });
  await us.send(404, "POST", "bookings", { title: "A", client_id: "nope" });
});

test("filters and pages", async () => {
  const me = await agency();
  const [bea, client] = [await me.model("Bea"), await me.client("Vogue")];
  await me.booking({ title: "Early", starts_on: "2027-01-01", ends_on: "2027-01-10", client_id: client }, [bea], "option");
  await me.booking({ title: "Late 100%", starts_on: "2027-06-01" });
  await me.booking({ title: "No date" });
  const titles = async (query) => (await me.send(200, "GET", `bookings?${query}`)).bookings.map((b) => b.title);
  assert.deepEqual(await titles(""), ["No date", "Late 100%", "Early"]);
  assert.deepEqual(await titles("status=option"), ["Early"]);
  assert.deepEqual(await titles(`model=${bea}`), ["Early"]);
  assert.deepEqual(await titles(`client=${client}`), ["Early"]);
  assert.deepEqual(await titles("q=VOGUE"), ["Early"]);
  assert.deepEqual(await titles("q=%25"), ["Late 100%"]);
  assert.deepEqual(await titles("from=2027-01-05&to=2027-01-06"), ["Early"]);
  assert.deepEqual(await titles("from=2027-01-11"), ["Late 100%"]);
  const page = await me.send(200, "GET", "bookings?page=2");
  assert.deepEqual([page.bookings.length, page.total, page.pages], [0, 3, 1]);
  const file = await me.call("GET", me.api("bookings/calendar?status=option"));
  assert.match(file.headers.get("content-type"), /text\/calendar/);
  assert.match(file.data, /SUMMARY:Option: Early/);
  assert.doesNotMatch(file.data, /Late/);
});

test("schedule, contacts and checklist", async () => {
  const id = await us.booking({});
  await us.send(200, "PUT", `bookings/${id}/schedule`, { items: [{ day: "2027-03-02", time: "", what: "Travel" }, { day: "2027-03-01", time: "09:00", what: "Hair", place: "Unit 2" }] });
  await us.send(200, "PUT", `bookings/${id}/contacts`, { items: [{ name: "Zed", role: "Producer", phone: "07000", email: "Z@example.com", show_details: true }, { name: "Al" }] });
  await us.send(400, "PUT", `bookings/${id}/schedule`, { items: [{ day: "x", what: "Hair" }] });
  await us.send(400, "PUT", `bookings/${id}/contacts`, { items: Array.from({ length: 31 }, () => ({ name: "A" })) });
  const { id: item } = await us.send(201, "POST", `bookings/${id}/checklist`, { kind: "packing", label: "Nude heels" });
  await us.send(200, "PUT", `bookings/${id}/checklist/${item}`, { done: true });
  const saved = await us.read(id);
  assert.deepEqual(saved.schedule.map((s) => s.what), ["Hair", "Travel"]);
  assert.deepEqual(saved.contacts.map((c) => [c.name, c.email, c.show_details]), [["Zed", "z@example.com", true], ["Al", "", false]]);
  assert.deepEqual(saved.items, [{ id: item, kind: "packing", label: "Nude heels", done: true }]);
  await us.send(200, "DELETE", `bookings/${id}/checklist/${item}`);
  await us.send(404, "DELETE", `bookings/${id}/checklist/${item}`);
});

test("only people who may see money see or set fees", async () => {
  const id = await us.booking({ starts_on: "2027-09-01" });
  await us.send(201, "POST", `bookings/${id}/models`, { model: ada, fee: 123456 });
  await us.send(200, "PUT", `bookings/${id}/models/${ada}`, { fee: 654321 });
  await us.send(400, "PUT", `bookings/${id}/models/${ada}`, { fee: 1.5 });
  assert.equal((await us.read(id)).models[0].fee, 654321);
  assert.equal((await us.send(200, "GET", "bookings?from=2027-09-01")).bookings[0].fees, 654321);
  const [booker, viewer] = [await us.person("booker"), await us.person("viewer")];
  for (const call of [booker, viewer]) {
    const seen = [JSON.stringify(await us.read(id, call)), JSON.stringify(await us.send(200, "GET", "bookings", undefined, call))];
    for (const page of ["bookings", `bookings/${id}`, `bookings/${id}/sheet`]) seen.push(await expect(200, call, "GET", us.page(page)));
    for (const text of seen) assert.doesNotMatch(text, /654,?321|123,?456|6,543\.21|1,234\.56|"fees?"/);
    await us.send(403, "PUT", `bookings/${id}/models/${ada}`, { fee: 1 }, call);
  }
  const bea = await us.model("Bea");
  await us.send(403, "POST", `bookings/${id}/models`, { model: bea, fee: 1 }, booker);
  await us.send(201, "POST", `bookings/${id}/models`, { model: bea }, booker);
  await us.send(403, "POST", "bookings", { title: "A" }, viewer);
  await us.send(403, "DELETE", `bookings/${id}`, undefined, viewer);
  await us.send(403, "POST", `bookings/${id}/status`, { from: "enquiry", to: "option" }, viewer);
});

test("another workspace gets a 404 for everything", async () => {
  const id = await us.booking({ starts_on: "2027-10-01" }, [ada], "option");
  const { id: item } = await us.send(201, "POST", `bookings/${id}/checklist`, { kind: "wardrobe", label: "Coat" });
  await us.send(201, "POST", `bookings/${id}/share`, { until: "2027-01-10" });
  const share = (await us.read(id)).shares[0].id;
  const other = await agency();
  const mine = await other.booking({ starts_on: "2027-10-01" });
  const span = { model: ada, from: "2027-10-01", to: "2027-10-01" };
  const tries = [
    ["GET", ""], ["PUT", "", { title: "Taken" }], ["DELETE", ""], ["POST", "/status", { from: "option", to: "confirmed" }],
    ["POST", "/models", { model: ada }], ["PUT", `/models/${ada}`, { fee: 1 }], ["DELETE", `/models/${ada}`],
    ["PUT", "/options", { until: null }], ["DELETE", "/options", span], ["POST", "/options", span],
    ["PUT", "/schedule", { items: [] }], ["PUT", "/contacts", { items: [] }], ["POST", "/checklist", { kind: "packing", label: "x" }], ["PUT", `/checklist/${item}`, { done: true }], ["DELETE", `/checklist/${item}`],
    ["POST", "/share", { until: "2027-01-10" }], ["DELETE", `/share/${share}`], ["GET", "/calendar"],
  ];
  for (const [method, path, body] of tries) await other.send(404, method, `bookings/${id}${path}`, body);
  for (const page of ["", "/edit", "/sheet"]) await expect(404, other.call, "GET", other.page(`bookings/${id}${page}`));
  // Their own booking can't be pointed at our records either.
  await other.send(404, "POST", `bookings/${mine}/models`, { model: ada });
  await other.send(404, "PUT", `bookings/${mine}`, { title: "A", client_id: await us.client("Ours") });
  await other.send(404, "DELETE", `bookings/${mine}/checklist/${item}`);
  await other.send(404, "DELETE", `bookings/${mine}/share/${share}`);
  await expect(404, (await workspace()).call, "GET", us.api("bookings"));
  assert.equal((await us.read(id)).status, "option");
});

test("the pages open", async () => {
  const id = await us.booking({ title: "On <b>show</b>", starts_on: "2027-11-05", ends_on: "2027-11-06" }, [ada], "option");
  for (const page of ["bookings", "bookings/board", "bookings/calendar?day=2027-11-01", "bookings/calendar?view=week&day=2027-11-05", `bookings/${id}`, `bookings/${id}/edit`, `bookings/${id}/sheet`]) {
    const text = await expect(200, us.call, "GET", us.page(page));
    assert.match(text, /On &lt;b&gt;show/, page);
  }
  await expect(200, us.call, "GET", us.page("bookings/new?day=2027-11-05"));
  await expect(404, us.call, "GET", us.page("bookings/nope"));
});
