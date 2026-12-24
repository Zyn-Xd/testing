import assert from "node:assert/strict";
import { test } from "node:test";
import { agency, expect } from "./bookings-helper.mjs";
import { colleague, sent, sql } from "./contracts-helper.mjs";
import { account } from "./me-helper.mjs";

const pdf = Uint8Array.from("%PDF-1.4 test", (letter) => letter.charCodeAt(0));
const form = (rest = {}, name = "Passport.pdf", bytes = pdf) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({ kind: "Identity document", ...rest })) data.set(key, value);
  data.set("file", new File([bytes], name));
  return data;
};

test("a model sends files, and opens only those and the ones shared with them", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const [mine, beas] = [await account(me, ada), await account(me, bea)];
  const staff = async (name, record = ada) => (await me.send(201, "POST", "files", form({ about: "model", record }, name))).id;
  const [secret, release] = [await staff("Notes about her.pdf"), await staff("Release.pdf")];
  await me.send(200, "PUT", `files/${release}`, { shared: true });
  const { id } = await mine.send(201, "POST", "files", form({ expires_on: "2031-01-01" }, "Visa.pdf"));
  const page = await mine.page("files");
  assert.ok(page.includes("Release.pdf") && page.includes("Visa.pdf") && page.includes("Until") && !page.includes("Notes about her"));
  assert.equal(await mine.send(200, "GET", `files/${id}`), "%PDF-1.4 test");
  await mine.send(200, "GET", `files/${release}`);
  await mine.send(404, "GET", `files/${secret}`);
  for (const file of [id, release]) await beas.send(404, "GET", `files/${file}`);
  await mine.send(400, "POST", "files", form({}, "bad.pdf", Uint8Array.from([1, 2, 3])));
  const record = (await me.call("GET", me.page(`models/${ada}`))).data;
  assert.ok(record.includes("Visa.pdf") && record.includes("From the model") && record.includes("They can see it"));
  assert.ok((await me.call("GET", me.page("team/notices"))).data.includes("Ada sent you a file."));
  assert.equal(sql("SELECT count(*) AS n FROM activity WHERE subject_id = ? AND action = 'sent the agency a file as'", ada)[0].n, 1);

  // They can take back their own for a day, and nothing of the agency's.
  await mine.send(404, "DELETE", `files/${release}`);
  await beas.send(404, "DELETE", `files/${id}`);
  sql("UPDATE files SET created_at = created_at - 90000000 WHERE id = ?", id);
  await mine.send(409, "DELETE", `files/${id}`);
  const { id: slip } = await mine.send(201, "POST", "files", form({}, "Wrong one.pdf"));
  await mine.send(200, "DELETE", `files/${slip}`);
  const told = () => sql("SELECT text FROM model_news WHERE model_id = ? AND about = ?", ada, release).map((row) => row.text);
  assert.deepEqual(told(), ["A file for you: Release.pdf"]);
  await me.send(200, "PUT", `files/${release}`, { shared: false });
  assert.deepEqual(told(), [], "the file's name goes too");
  await mine.send(404, "GET", `files/${release}`);
});

test("sharing is only for a model's files, by people who change records", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, client] = [await me.model("Ada"), await me.client("Acme")];
  const { id } = await me.send(201, "POST", "files", form({ about: "client", record: client }));
  await me.send(400, "PUT", `files/${id}`, { shared: true });
  const { id: hers } = await me.send(201, "POST", "files", form({ about: "model", record: ada }));
  await me.send(403, "PUT", `files/${hers}`, { shared: true }, await me.person("viewer"));
  await other.send(404, "PUT", `files/${hers}`, { shared: true });
  const { id: money } = await me.send(201, "POST", "files", form({ about: "model", record: ada, money: "on" }));
  await me.send(404, "PUT", `files/${money}`, { shared: true }, await me.person("booker"));
});

test("a model reads the contracts they were asked to sign, and changing their address opens no others", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const mine = await account(me, ada);
  const contract = async (title, email) => {
    const made = await sent(me, { body: `The text of ${title}.`, values: {}, signers: [{ name: "Ann", part: "Model", email }] });
    const id = made.path.split("/").at(-1);
    sql("UPDATE contract_documents SET model_id = ? WHERE id = ?", ada, id);
    return id;
  };
  const [own, clients] = [await contract("hers", mine.email), await contract("theirs", `client-${me.handle}@example.com`)];
  const list = await mine.page("files");
  assert.ok(list.includes(own) && list.includes("Waiting for you to sign") && !list.includes(clients));
  assert.ok((await mine.page(`files/${own}`)).includes("The text of hers."));
  assert.equal((await mine.call("GET", `${mine.base}/files/${clients}`)).status, 404);
  sql("UPDATE users SET email = ? WHERE email = ?", `client-${me.handle}@example.com`, mine.email);
  assert.equal((await mine.call("GET", `${mine.base}/files/${clients}`)).status, 404);
  assert.ok((await mine.page("files")).includes(own));
  assert.equal((await (await colleague(me, "viewer")).call("GET", `${mine.base}/files/${own}`)).status, 404);
  await expect(404, mine.call, "GET", me.api(`contracts/documents/${own}`));
});
