import assert from "node:assert/strict";
import { test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";

test("the board can show one model or one branch", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  await me.booking({ title: "With Ada", starts_on: "2027-03-01" }, [ada]);
  const theirs = await me.booking({ title: "With Bea", starts_on: "2027-03-02" }, [bea]);
  const board = async (query) => {
    const page = await expect(200, me.call, "GET", me.page(`bookings/board?${query}`));
    return ["With Ada", "With Bea"].filter((title) => page.includes(`>${title}<`));
  };
  assert.deepEqual(await board(""), ["With Ada", "With Bea"]);
  assert.deepEqual(await board(`model=${bea}`), ["With Bea"]);
  const { id: branch } = await me.send(201, "POST", "team/branches", { name: "Leeds" });
  await me.send(200, "PUT", "team/branches/move", { kind: "jobs", id: theirs, branch });
  assert.deepEqual(await board(`branch=${branch}`), ["With Bea"]);
  assert.deepEqual(await board("branch=none"), ["With Ada"]);
  assert.match(await expect(200, me.call, "GET", me.page("bookings/board?model=nobody")), /No bookings match/);
});
