import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { deviceName } from "../../lib/platform/team/device-name.ts";
import { rolesToGive, whyNotChange, whyNotHandOver, whyNotRemove } from "../../lib/platform/team/rules.ts";
import { CHANGE_ROLE, HAND_OVER, LAST_OWNER_OF, OPEN_INVITE, REMOVE_PERSON } from "../../lib/platform/team/sql.ts";
import { dayEnd, dayStart, isTimezone } from "../../lib/platform/team/time.ts";

const p = (role, id = role) => ({ id, role });
const all = ["viewer", "booker", "manager", "owner"];

test("managers can't create, change or remove owners", () => {
  assert.deepEqual(rolesToGive("manager"), ["viewer", "booker", "manager"]);
  for (const to of all) assert.ok(whyNotChange(p("manager"), p("owner"), to, 3), to);
  for (const from of all) assert.ok(whyNotChange(p("manager"), p(from, "x"), "owner", 3), from);
  assert.ok(whyNotRemove(p("manager"), p("owner"), 3));
  assert.equal(whyNotChange(p("manager"), p("viewer"), "manager", 1), null);
  assert.equal(whyNotRemove(p("manager"), p("manager", "other"), 1), null);
});

test("nobody raises their own role", () => {
  all.forEach((from, i) => { for (const to of all.slice(i + 1)) assert.ok(whyNotChange(p(from), p(from), to, 2), `${from} to ${to}`); });
  assert.equal(whyNotChange(p("manager"), p("manager"), "viewer", 1), null);
});

test("bookers and viewers can only leave", () => {
  for (const role of ["booker", "viewer"]) {
    assert.deepEqual(rolesToGive(role), []);
    assert.ok(whyNotChange(p(role), p("viewer", "x"), "booker", 1));
    assert.ok(whyNotRemove(p(role), p("viewer", "x"), 1));
    assert.equal(whyNotRemove(p(role), p(role), 1), null);
    assert.ok(whyNotHandOver(p(role), p("viewer", "x")));
  }
});

test("the last owner stays", () => {
  assert.ok(whyNotChange(p("owner"), p("owner"), "manager", 1));
  assert.ok(whyNotRemove(p("owner"), p("owner"), 1));
  assert.equal(whyNotChange(p("owner"), p("owner"), "manager", 2), null);
  assert.equal(whyNotRemove(p("owner"), p("owner"), 2), null);
  assert.equal(whyNotHandOver(p("owner"), p("viewer")), null);
  assert.ok(whyNotHandOver(p("owner"), p("owner")));
});

/** A workspace in memory, with the real tables. `people` is [[id, role]]. */
function database(people) {
  const db = new DatabaseSync(":memory:");
  for (const file of ["0003_platform", "0080_team"]) db.exec(readFileSync(new URL(`../../migrations/${file}.sql`, import.meta.url), "utf8"));
  db.exec("INSERT INTO orgs (id, handle, name, kind, created_at) VALUES ('o', 'o', 'O', 'agency', 0)");
  for (const [id, role] of people) {
    db.prepare("INSERT INTO users VALUES (?, ?, ?, 'x', 0)").run(id, `${id}@example.com`, id);
    db.prepare("INSERT INTO members VALUES ('o', ?, ?, 0)").run(id, role);
  }
  return db;
}
const rolesIn = (db) => Object.fromEntries(db.prepare("SELECT user_id, role FROM members ORDER BY user_id").all().map((m) => [m.user_id, m.role]));

test("the SQL keeps an owner even when the rules were checked too early", () => {
  // Both requests saw two owners. Only the first may go through.
  const leaving = database([["a", "owner"], ["b", "owner"]]);
  const leave = (id) => leaving.prepare(REMOVE_PERSON).run("o", id, "owner", id, "owner").changes;
  assert.deepEqual([leave("a"), leave("b")].map(Number), [1, 0]);
  assert.deepEqual(rolesIn(leaving), { b: "owner" });

  const lowering = database([["a", "owner"], ["b", "owner"]]);
  const lower = (actor, target) => Number(lowering.prepare(CHANGE_ROLE).run("o", target, "owner", actor, "owner", "viewer").changes);
  assert.deepEqual([lower("a", "b"), lower("b", "a"), lower("a", "a")], [1, 0, 0]);
  assert.deepEqual(rolesIn(lowering), { a: "owner", b: "viewer" });
});

test("the SQL refuses someone whose own role has just changed", () => {
  const db = database([["a", "owner"], ["m", "booker"], ["v", "viewer"]]);
  assert.equal(Number(db.prepare(CHANGE_ROLE).run("o", "v", "viewer", "m", "manager", "booker").changes), 0);
  assert.equal(Number(db.prepare(REMOVE_PERSON).run("o", "v", "viewer", "m", "manager").changes), 0);
});

test("handing over swaps both roles at once", () => {
  const db = database([["a", "owner"], ["v", "viewer"], ["b", "booker"]]);
  assert.equal(Number(db.prepare(HAND_OVER).run("o", "v", "a").changes), 2);
  assert.deepEqual(rolesIn(db), { a: "manager", b: "booker", v: "owner" });
  assert.equal(Number(db.prepare(HAND_OVER).run("o", "b", "a").changes), 0);
});

test("an invite stops when it ends, or when its maker couldn't make it any more", () => {
  const db = database([["a", "owner"], ["m", "manager"]]);
  const add = (id, role, by, ends) => db.prepare("INSERT INTO team_invites (id, org_id, email, role, hash, created_by, created_at, expires_at) VALUES (?, 'o', 'x@example.com', ?, ?, ?, 0, ?)").run(id, role, id, by, ends);
  const later = Date.now() + 60_000;
  add("ended", "viewer", "a", Date.now() - 1000);
  add("good", "manager", "m", later);
  add("owner", "owner", "a", later);
  const open = () => db.prepare(`SELECT i.id FROM team_invites i WHERE ${OPEN_INVITE} ORDER BY i.id`).all().map((r) => r.id);
  assert.deepEqual(open(), ["good", "owner"]);
  db.exec("UPDATE members SET role = 'manager' WHERE user_id = 'a'; UPDATE members SET role = 'booker' WHERE user_id = 'm'");
  assert.deepEqual(open(), []);
});

test("workspaces with only one owner are found", () => {
  const db = database([["a", "owner"], ["v", "viewer"]]);
  const found = (id) => db.prepare(LAST_OWNER_OF).all(id).map((r) => [r.org_id, r.people]);
  assert.deepEqual([found("a"), found("v")], [[["o", 2]], []]);
  db.exec("UPDATE members SET role = 'owner'");
  assert.deepEqual(found("a"), []);
});

test("days start at the workspace's own midnight", () => {
  const iso = (ms) => new Date(ms).toISOString();
  assert.equal(iso(dayStart("2026-01-10", "Europe/London")), "2026-01-10T00:00:00.000Z");
  assert.equal(iso(dayStart("2026-07-10", "Europe/London")), "2026-07-09T23:00:00.000Z");
  assert.equal(iso(dayStart("2026-07-10", "America/New_York")), "2026-07-10T04:00:00.000Z");
  assert.equal(iso(dayStart("2026-07-10", "Pacific/Auckland")), "2026-07-09T12:00:00.000Z");
  // The clocks go forward on this day, so it's 23 hours long.
  assert.equal(dayEnd("2026-03-29", "Europe/London") - dayStart("2026-03-29", "Europe/London"), 23 * 3_600_000);
  assert.deepEqual(["Europe/Paris", "UTC", "Nowhere/Here", "", null, "+01:00"].map(isTimezone), [true, true, false, false, false, false]);
});

test("devices get a readable name", () => {
  const win = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
  assert.equal(deviceName(win), "Chrome on Windows");
  assert.equal(deviceName(`${win} Edg/140.0`), "Edge on Windows");
  assert.equal(deviceName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1"), "Safari on iPhone");
  assert.equal(deviceName("<script>"), "Unknown device");
  assert.equal(deviceName(null), "Unknown device");
});
