import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor, workspace } from "./helper.mjs";

const hrefs = (html) => new Set([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]));

test("the front page leads to sign-up, sign-in and the example", async () => {
  const guest = visitor();
  const { status, data } = await guest("GET", "/");
  assert.equal(status, 200);
  for (const path of ["/join", "/enter", "/demo"]) {
    assert.ok(hrefs(data).has(path), path);
    assert.equal((await guest("GET", path)).status, 200, path);
  }
  assert.ok(hrefs((await guest("GET", "/demo")).data).has("/"));
  assert.deepEqual([...hrefs(data)].filter((href) => /^\/(models|bookings)\//.test(href)), [], "the example calendar opens nothing");
});

test("someone signed in goes to their studio, and a new one says where to start", async () => {
  const me = await workspace("solo");
  const front = hrefs((await me.call("GET", "/")).data);
  assert.ok(front.has("/studio") && !front.has("/join"));
  const home = hrefs((await me.call("GET", me.page())).data);
  for (const path of ["models/new", "clients/new", "bookings/new"]) assert.ok(home.has(me.page(path)), path);
});

test("every film and photo on the front page is there", async () => {
  const guest = visitor();
  const { data } = await guest("GET", "/");
  const files = new Set([...data.matchAll(/(?:src|poster)="(\/(?:film|img)\/[^"]+)"/g)].map((m) => m[1]));
  assert.equal([...files].filter((file) => file.endsWith(".mp4")).length, 5);
  for (const file of files) {
    const { status, headers } = await guest("GET", file);
    assert.equal(status, 200, file);
    assert.match(headers.get("content-type"), /^(video|image)\//, file);
  }
  assert.doesNotMatch(data, /Pause films|Play films/);
});
