import assert from "node:assert/strict";
import { test } from "node:test";
import "./site-code.mjs";
import { advice, described, isLink, linkHref, pageImages, place, placeholders, problems, shownDoc, withoutLost } from "../../lib/platform/site/rules.ts";
import { colourSets, contrast, fontFiles, lettering, oneSide, styles, themeColours, themeCss, unreadable } from "../../lib/platform/site/theme.ts";

const { choices, matching, readWanted } = await import("../../lib/platform/site/filter.ts");
const both = (en = "", fr = "") => ({ en, fr });
const page = (sections, part) => ({ id: "p1", kind: "custom", slug: "a", inMenu: true, name: both("A"), title: both(), description: both("About A."), sections, ...part });
const text = (part) => ({ id: "s", type: "text", heading: both("Heading"), body: both("Body"), image: "", side: "left", tone: "plain", ...part });
const theme = { colours: "gallery", accent: "", type: "display", size: "calm", corners: "square" };

test("dragging puts a row anywhere, and nowhere silly", () => {
  const list = ["a", "b", "c", "d"];
  assert.deepEqual(place(list, 0, 2), ["b", "c", "a", "d"]);
  assert.deepEqual(place(list, 3, 0), ["d", "a", "b", "c"]);
  for (const [from, to] of [[1, 1], [4, 0], [0, 4], [-1, 2]]) assert.equal(place(list, from, to), list);
});

test("your own colours have to be readable", () => {
  assert.equal(unreadable({ page: "#ffffff", ink: "#000000" }), "");
  assert.match(unreadable({ page: "#ffffff", ink: "#aaaaaa" }), /2\.3 to 1/);
  assert.match(unreadable({ page: "#ffffff", ink: "#777777" }), /4\.4 to 1/, "just under is never rounded up to enough");
  // Whatever passes, everything made from it can be read too.
  let tried = 0;
  for (let n = 1; n < 0x1000000; n += 104_729) for (const other of ["#ffffff", "#000000", "#f2d7c9", "#123c2e"]) {
    const own = { page: `#${n.toString(16).padStart(6, "0")}`, ink: other };
    if (unreadable(own)) continue;
    tried++;
    const { light: c, dark } = themeColours({ ...theme, own });
    assert.deepEqual(c, dark);
    for (const [a, b] of [["ink", "page"], ["ink", "card"], ["soft", "page"], ["soft", "card"], ["onAccent", "accent"]]) assert.ok(contrast(c[a], c[b]) >= 4.5, `${own.page} ${own.ink}: ${a} on ${b}`);
  }
  assert.ok(tried > 100);
});

test("a site that never chose the new shapes looks exactly as before", () => {
  assert.equal(themeCss(theme), ":root{--page:light-dark(#ffffff,#111111);--ink:light-dark(#141414,#f4f4f4);--soft:light-dark(#5c5c5c,#b0b0b0);--line:light-dark(#d9d9d9,#3a3a3a);--card:light-dark(#f2f2f2,#1d1d1d);--accent:light-dark(#141414,#f4f4f4);--on-accent:light-dark(#ffffff,#000000);--corner:0px;--button-corner:0px;--font-display:\"Darker Grotesque\",\"Arial Narrow\",sans-serif;--head-weight:800;--head-line:0.86;--head-space:-.02em;--h1:clamp(60px,9vw,132px);--h2:clamp(44px,5vw,68px)}");
  const css = themeCss({ ...theme, buttons: "soft", spacing: "airy", mode: "dark", type: "poster" });
  for (const part of ["--button-corner:10px", "--space-y:", "color-scheme:dark", "--head-case:uppercase", '--font-sans:"Instrument Sans"']) assert.ok(css.includes(part), part);
  assert.equal(oneSide({ ...theme, own: { page: "#ffffff", ink: "#000000" }, mode: "dark" }), "");
  assert.match(themeCss({ ...theme, own: { page: "#101010", ink: "#ffffff" } }), /color-scheme:dark/);
  assert.deepEqual([fontFiles("modern"), fontFiles("classic")], [["instrument-sans"], ["hanken-grotesk", "bodoni-moda"]]);
  assert.ok(Object.keys(colourSets).length >= 15 && Object.keys(lettering).length >= 9 && styles.length >= 13);
});

test("placeholder words are found wherever they are", () => {
  const found = placeholders({ a: both("Hello [Replace: your name].", "[À remplacer : votre nom]"), rows: [{ b: "[Replace: your name]" }, "[sic]", "[Replace later"] }, false);
  assert.deepEqual(found, ["[Replace: your name]"]);
  assert.equal(placeholders(both("Done", "[À remplacer : votre nom]"), true).length, 1);
  const say = (sections, part, settings = {}) => problems({ settings, pages: [page(sections, part)] }, 1).map((p) => p.text);
  assert.match(say([text({ body: both("[Replace: your story]") })])[0], /section 1 \(Text\) still has words to replace: \[Replace: your story\]/);
  assert.match(say([text()], { title: both("[Replace: a title]") })[0], /words for search engines/);
  assert.deepEqual(say([text(), text({ id: "t", hidden: true, body: both("[Replace: later]") })]), [], "hidden sections can wait");
});

test("unfinished new sections, closed forms and empty boards are named", () => {
  const found = (section, now) => problems({ settings: {}, pages: [page([{ id: "s", heading: both("H"), ...section }])] }, 1, now).map((p) => p.text)[0] ?? "";
  const button = { label: both("Apply"), to: "site:apply" };
  assert.match(found({ type: "action", text: both(), tone: "plain", button }, { applying: false }), /which is closed/);
  assert.equal(found({ type: "action", text: both(), tone: "plain", button }, { applying: true }), "");
  assert.match(found({ type: "split", tone: "plain", body: both("x"), image: "", side: "left", button: { label: both(), to: "" } }), /needs a photo/);
  assert.match(found({ type: "services", intro: both(), layout: "list", services: [] }), /everything you do/);
  assert.match(found({ type: "team", intro: both(), people: [{ name: "" }] }), /every person/);
  assert.match(found({ type: "clients", intro: both(), tone: "plain", clients: [] }), /every client/);
  assert.match(found({ type: "steps", intro: both(), tone: "plain", steps: [{ name: both() }] }), /every step/);
  assert.match(found({ type: "statement", words: both() }), /no words/);
  assert.match(found({ type: "hours", address: both(), days: [], note: both() }), /address or opening hours/);
  assert.match(found({ type: "hours", address: both(), days: [{ name: both("Monday"), hours: both() }], note: both() }), /every row/);
  assert.match(found({ type: "models", intro: both(), show: "board", board: "Men", models: [] }, { boards: ["Women"] }), /nobody is on/);
  for (const type of ["news", "calls"]) assert.equal(found({ type, intro: both(), count: 3 }), "");
});

test("buttons lead to the site's own pages", () => {
  assert.ok(isLink("site:apply") && isLink("site:news") && !isLink("site:admin") && !isLink("site:constructor") && !isLink("site:"));
  assert.equal(linkHref("site:castings", "leeds", [], "fr"), "/m/leeds/fr/castings");
});

test("advice covers what search engines and screen readers miss", () => {
  assert.deepEqual(["A woman in a red coat", "", "IMG_2041.jpg", "photo 3", "DSC-0001", "Image of a coat"].map(described), [true, false, false, false, false, true]);
  const images = [{ id: "i1", alt_en: "IMG_1.jpg", alt_fr: "" }, { id: "i2", alt_en: "Two people", alt_fr: "Deux personnes" }];
  const say = (part, settings = {}) => advice({ settings, pages: [page([text({ image: "i1" })], part)] }, images).map((one) => one.text);
  assert.deepEqual(say({}), ["A: one photo needs a proper description."]);
  assert.equal(say({ share: "i2" }, { french: true }).length, 2);
  assert.match(say({ description: both() })[0], /no description/);
  assert.match(say({ title: both("x".repeat(66)) })[0], /66 letters/);
  assert.equal(say({ description: both(), noindex: true }).length, 1, "a page kept from search engines needs no description");
});

test("the shared photo comes first, and lost photos leave their row", () => {
  assert.deepEqual(pageImages(page([text({ image: "b" })], { share: "a" })), ["a", "b"]);
  const team = withoutLost({ type: "team", people: [{ name: "Robin", image: "gone" }, { name: "Sam", image: "kept" }] }, (id) => id === "kept");
  assert.deepEqual(team.people, [{ name: "Robin", image: "" }, { name: "Sam", image: "kept" }]);
  assert.equal(shownDoc({ settings: {}, pages: [page([text({ hidden: true }), text({ id: "t" })])] }).pages[0].sections.length, 1);
});

const model = (name, sizes, board = "") => ({ name, board, measurements: sizes && { height: null, hair: "", eyes: "", ...sizes } });
const none = { board: "", find: "", hair: "", eyes: "", from: null, to: null };
test("filters use only what is public", () => {
  const list = [model("Ada", { height: 178, hair: "Red", eyes: "Green" }), model("Bea", { height: 171.5, hair: "red ", eyes: "Brown" }), model("Cleo", null), model("Dora", { hair: "Black", eyes: "Brown" })];
  const offered = choices(list);
  assert.deepEqual([offered.hair, offered.eyes, offered.heights, offered.name], [["Black", "Red"], ["Brown", "Green"], [170, 175, 180], false]);
  const names = (part) => matching(list, { ...none, ...part }).map((m) => m.name);
  assert.deepEqual(names({}), ["Ada", "Bea", "Cleo", "Dora"]);
  assert.deepEqual(names({ hair: "RED" }), ["Ada", "Bea"]);
  assert.deepEqual(names({ from: 175 }), ["Ada"]);
  assert.deepEqual(names({ to: 175, eyes: "brown" }), ["Bea"]);
  assert.deepEqual(names({ find: "cle" }), ["Cleo"]);
  assert.equal(names({ hair: "Blue" }).length, 4, "an old link to a colour that is gone shows everyone");
  const hidden = [model("Ada", null), model("Bea", null)];
  assert.deepEqual([choices(hidden).heights, matching(hidden, { ...none, from: 180, hair: "Red" }).length], [[], 2]);
  assert.deepEqual(readWanted({ from: "175", to: "1e9", hair: ["a"], find: " zoe " }), { ...none, from: 175, find: "zoe" });
});
