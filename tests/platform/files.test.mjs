import assert from "node:assert/strict";
import { test } from "node:test";
import { fileType, tidyName } from "../../lib/platform/files/types.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";

const pdf = (length = 200) => Uint8Array.from({ length }, (_, i) => (i < 5 ? "%PDF-".charCodeAt(i) : (i * 31) % 256));
const form = (about, record, { bytes = pdf(), name = "Passport.pdf", ...rest } = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({ about, record, kind: "Identity document", ...rest })) data.set(key, value);
  data.set("file", new File([bytes], name));
  return data;
};

test("a file is what its first bytes say, whatever its name", () => {
  const bytes = (text) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));
  assert.equal(fileType(bytes("<html><script>"), "photo.jpg"), null);
  assert.equal(fileType(bytes("PK\u0003\u0004"), "bad.zip"), null);
  assert.equal(fileType(bytes("PK\u0003\u0004"), "Brief.DOCX").ending, "docx");
  assert.equal(tidyName('../../a"b\r\n.exe', "pdf"), ".. .. a b.pdf");
  assert.equal(tidyName(".pdf", "pdf"), "File.pdf");
});

test("files are kept whole, listed, opened and deleted", async () => {
  const me = await agency();
  const [ada, client] = [await me.model("Ada"), await me.client("Acme")];
  const job = await me.booking({ title: "Coat shoot" });
  const big = pdf(2_500_000);
  const { id } = await me.send(201, "POST", "files", form("model", ada, { bytes: big, expires_on: "2020-01-01" }));
  await me.send(201, "POST", "files", form("client", client, { name: "Brief é.pdf" }));
  await me.send(201, "POST", "files", form("job", job));
  const page = (await me.call("GET", me.page(`models/${ada}`))).data;
  assert.ok(page.includes("Passport.pdf") && page.includes("Ran out"));
  assert.ok((await me.call("GET", me.page(`clients/${client}`))).data.includes("Brief é.pdf"));
  assert.ok((await me.call("GET", me.page(`bookings/${job}`))).data.includes("Passport.pdf"));
  assert.match((await me.call("GET", me.page("todo"))).data, /Files running out/);
  const saved = await fetch(`${process.env.SITE ?? "http://localhost:5173"}${me.api(`files/${id}`)}`);
  assert.equal(saved.status, 401);
  const parts = sql("SELECT body FROM file_parts WHERE file_id = ? ORDER BY part", id);
  assert.ok(parts.length > 1 && Buffer.concat(parts.map((p) => Buffer.from(p.body, "base64"))).equals(Buffer.from(big)));
  const opened = await me.call("GET", me.api(`files/${id}`));
  assert.deepEqual([opened.status, opened.headers.get("x-content-type-options"), opened.data === new TextDecoder().decode(big)], [200, "nosniff", true]);
  assert.match(opened.headers.get("content-disposition"), /^attachment/);
  assert.match((await me.call("GET", me.page("team/history"))).data, /opened a file of/);
  await me.send(200, "DELETE", `files/${id}`);
  await me.send(404, "GET", `files/${id}`);
  assert.equal(sql("SELECT count(*) AS n FROM file_parts WHERE file_id = ?", id)[0].n, 0);
});

test("files stay with the right people, and bad ones are refused", async () => {
  const [me, other] = [await agency(), await agency()];
  const ada = await me.model("Ada");
  const { id } = await me.send(201, "POST", "files", form("model", ada, { name: "Rates.pdf", money: "on" }));
  const [booker, viewer] = [await me.person("booker"), await me.person("viewer")];
  await me.send(404, "GET", `files/${id}`, undefined, booker);
  await me.send(404, "DELETE", `files/${id}`, undefined, booker);
  assert.ok(!(await booker("GET", me.page(`models/${ada}`))).data.includes("Rates.pdf"));
  await me.send(403, "POST", "files", form("model", ada, { money: "on" }), booker);
  await me.send(403, "GET", `files/${id}`, undefined, viewer);
  assert.ok(!(await viewer("GET", me.page(`models/${ada}`))).data.includes("Add a file"));
  await other.send(404, "GET", `files/${id}`);
  await other.send(404, "DELETE", `files/${id}`);
  await other.send(404, "POST", "files", form("model", ada));
  assert.equal((await visitor()("GET", me.api(`files/${id}`))).status, 401);
  await me.send(400, "POST", "files", form("model", ada, { bytes: Buffer.from("<html>"), name: "a.pdf" }));
  await me.send(400, "POST", "files", form("model", ada, { kind: "Anything" }));
  await me.send(413, "POST", "files", form("model", ada, { bytes: pdf(4_000_001) }));
  await me.send(400, "POST", "files", form("team", ada));
});
