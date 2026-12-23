import assert from "node:assert/strict";
import { test } from "node:test";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";

test("tasks are given, changed, ticked off and put back", async () => {
  const me = await agency();
  const [booker, viewer] = [await me.person("booker"), await me.person("viewer")];
  const idOf = (role) => sql("SELECT id FROM users WHERE email = ?", `${role}-${me.handle}@example.com`)[0].id;
  const { id } = await me.send(201, "POST", "tasks", { title: "Book the van", for_user: idOf("booker"), due_on: "2020-01-01" });
  assert.match((await booker("GET", me.page("team/notices"))).data, /gave you a task: Book the van/);
  const seen = (await viewer("GET", me.page("todo"))).data;
  assert.ok(seen.includes("Book the van") && !seen.includes("Add a task"));
  await me.send(200, "PUT", `tasks/${id}`, { title: "Book two vans", for_user: "", due_on: "" }, booker);
  assert.deepEqual({ ...sql("SELECT title, for_user, due_on FROM team_tasks WHERE id = ?", id)[0] }, { title: "Book two vans", for_user: null, due_on: null });
  await me.send(200, "PUT", `tasks/${id}`, { done: true }, booker);
  assert.match((await me.call("GET", me.page("todo"))).data, /Done lately/);
  await me.send(200, "PUT", `tasks/${id}`, { done: false });
  assert.equal(sql("SELECT done_at FROM team_tasks WHERE id = ?", id)[0].done_at, null);
  await me.send(404, "POST", "tasks", { title: "Look", for_user: idOf("viewer") });
  await me.send(403, "POST", "tasks", { title: "Look" }, viewer);
  await me.send(400, "POST", "tasks", { title: " " });
  await me.send(400, "POST", "tasks", { title: "Look", due_on: "soon" });
  const other = await agency();
  await other.send(404, "PUT", `tasks/${id}`, { done: true });
  await other.send(404, "DELETE", `tasks/${id}`);
  await me.send(200, "DELETE", `tasks/${id}`);
  await me.send(404, "DELETE", `tasks/${id}`);
});
