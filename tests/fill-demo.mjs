// Fills the sample agency on your own computer with photos, sizes, a client link and a website: `npm run demo`.
// Running it again keeps what is already there and only makes a new client link. The names and sizes are made up.
import { readFile } from "node:fs/promises";
import { site, visitor } from "./platform/helper.mjs";

const account = { name: "Demo Owner", email: "demo@example.com", password: "demo studio password", workspace: "Demo Agency", handle: "demo-agency", kind: "agency" };
const people = [
  { name: "Sample Amara", portfolio: ["about"], height: 176, shoe: 40, hair: "Black", eyes: "Brown" },
  { name: "Sample Ben", portfolio: ["full-length"], height: 186, shoe: 44, hair: "Black", eyes: "Brown" },
  { name: "Sample Chloe", portfolio: ["dig-face", "dig-half", "dig-front", "dig-side"], digitals: ["dig-front", "dig-side"], height: 175, shoe: 39, hair: "Silver", eyes: "Green" },
  { name: "Sample Dev", portfolio: ["look-4"], height: 183, shoe: 43, hair: "Black", eyes: "Brown" },
  { name: "Sample Elif", portfolio: ["look-5"], height: 174, shoe: 39, hair: "Brown", eyes: "Brown" },
  { name: "Sample Finn", portfolio: ["look-2"], height: 185, shoe: 44, hair: "Brown", eyes: "Brown" },
  { name: "Sample Grace", portfolio: ["look-7", "look-1"], height: 173, shoe: 38, hair: "Black", eyes: "Brown" },
];

const call = visitor();
const say = async (method, path, body) => {
  const { status, data } = await call(method, path, body);
  if (status >= 400) throw new Error(`${method} ${path}: ${status} ${JSON.stringify(data).slice(0, 200)}`);
  return data;
};
const api = (path) => `/api/studio/${account.handle}/${path}`;
const picture = async (name) => new Blob([await readFile(new URL(`../public/img/${name}.webp`, import.meta.url))]);

if ((await call("POST", "/api/studio/enter", account)).status !== 200) await say("POST", "/api/studio/join", account);

const { models } = await say("GET", api("models"));
const ids = [];
for (const { name, portfolio, digitals = [], ...sizes } of people) {
  const id = models.find((m) => m.name === name)?.id ?? (await say("POST", api("models"), { name })).id;
  ids.push(id);
  const { model } = await say("GET", api(`models/${id}`));
  for (const [book, names] of Object.entries({ portfolio, digitals })) {
    // Photos are added in this order, so whatever is missing comes after the ones already there.
    for (const file of names.slice(model.photos.filter((p) => p.book === book).length)) {
      const form = new FormData();
      form.set("book", book);
      form.set("big", await picture(file), "big.webp");
      form.set("small", await picture(`${file}-s`), "small.webp");
      await say("POST", api(`models/${id}/photos`), form);
    }
  }
  if (!model.measurements.length) await say("PUT", api(`models/${id}/measurements`), { takenOn: "2026-12-01", chest: null, waist: null, hips: null, inseam: null, ...sizes });
}

if ((await call("POST", api("site"), {})).status === 201) {
  for (const id of ids) await say("PUT", api(`site/models/${id}`), { shows: "photo" });
  const read = async () => say("GET", `/studio/${account.handle}/site`);
  for (const id of new Set([...(await read()).matchAll(/site\/pages\/([0-9a-f-]{36})/g)].map((m) => m[1]))) {
    const { page } = await say("GET", api(`site/pages/${id}`));
    if (page.kind !== "about") continue;
    const [words] = page.sections;
    await say("PUT", api(`site/pages/${id}`), { ...page, sections: [{ ...words, body: { en: "This is a sample agency, to show what a website made in the studio looks like. The people on it are examples.", fr: "" } }] });
  }
  await say("POST", api("site/publish"), { revision: Number((await read()).match(/\\?"revision\\?":(\d+)/)?.[1]) });
}
// Each of them has their own page on the website.
for (const id of ids) await say("PUT", api(`site/models/${id}`), { shows: "sizes", page: true });

const { id } = await say("POST", api("castings/packages"), { title: "Winter coats", intro: "Here are four people for your January shoot. Tell us who you like.", client_id: null, casting_id: null, models: ids.slice(0, 4).map((model_id) => ({ model_id, note: "" })) });
const { path } = await say("POST", api(`castings/packages/${id}/links`), { name: "Example client", days: 90 });

console.log(`The sample agency is ready.\nIts website:          ${site}/m/${account.handle}\nWhat a client sees:   ${site}${path}\nSign in at ${site}/enter with ${account.email} and "${account.password}".`);
