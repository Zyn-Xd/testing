import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { imageInfo } from "../../lib/platform/site/image-info.ts";
import { cardRows, isLink, isSlug, linkHref, move, pagePath, photoRows, problems, readPath, withoutLost } from "../../lib/platform/site/rules.ts";
import { colourSets, contrast, isColour, lettering, standOut, styles, themeColours, themeCss, wordsOn } from "../../lib/platform/site/theme.ts";

const both = (en = "", fr = "") => ({ en, fr });
const base = (part) => ({ id: "s", heading: both("Heading"), ...part });
const page = (sections, part) => ({ id: "p1", kind: "custom", slug: "a", inMenu: true, name: both("A"), title: both(), description: both(), sections, ...part });
const site = (...pages) => ({ settings: {}, pages });

test("contrast matches the published examples", () => {
  assert.equal(contrast("#000000", "#ffffff"), 21);
  assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
  assert.equal(contrast("#123456", "#123456"), 1);
});

test("every set of colours can be read, in light and dark", () => {
  for (const colours of Object.keys(colourSets)) {
    for (const [mode, c] of Object.entries(themeColours({ colours, accent: "" }))) {
      const least = (a, b, needed) => assert.ok(contrast(c[a], c[b]) >= needed, `${colours} ${mode}: ${a} on ${b} is ${contrast(c[a], c[b]).toFixed(2)}`);
      for (const back of ["page", "card"]) { least("ink", back, 7); least("soft", back, 4.5); }
      least("onAccent", "accent", 4.5);
      least("accent", "page", 3);
    }
  }
});

test("any chosen colour ends up readable", () => {
  for (let n = 0; n < 0x1000000; n += 40_009) {
    const accent = `#${n.toString(16).padStart(6, "0")}`;
    assert.ok(contrast(wordsOn(accent), accent) >= 4.5, accent);
    for (const side of Object.values(themeColours({ colours: "sky", accent }))) {
      assert.ok(isColour(side.accent) && contrast(side.accent, side.page) >= 3 && contrast(side.onAccent, side.accent) >= 4.5, accent);
    }
  }
  assert.equal(standOut("#1f5fbf", "#ffffff"), "#1f5fbf", "a good colour is left alone");
  assert.equal(isColour("#fff;}"), false);
  assert.match(themeCss({ colours: "coral", accent: "", type: "plain", size: "calm", corners: "round" }), /^:root\{--page:light-dark\(#ffffff,#170d14\)/);
});

test("every style is complete, different, and has its font", async () => {
  for (const { name, theme } of styles) {
    assert.ok(colourSets[theme.colours] && lettering[theme.type], name);
    assert.ok(themeCss(theme).includes(theme.type === "plain" ? "--font-display:var(--font-sans)" : `--font-display:${lettering[theme.type].family}`), name);
  }
  assert.equal(new Set(styles.map(({ theme }) => JSON.stringify(theme))).size, styles.length);
  for (const { file } of Object.values(lettering)) assert.equal((await readFile(new URL(`../../public/fonts/${file}.woff2`, import.meta.url))).subarray(0, 4).toString(), "wOF2", file);
  assert.match(themeCss({ ...styles[0].theme, colours: "night" }), /color-scheme:dark/);
});

test("photos are recognised by their bytes", async () => {
  const webp = await readFile(new URL("../../public/img/hero-s.webp", import.meta.url));
  const info = imageInfo(webp);
  assert.equal(info.type, "image/webp");
  assert.ok(info.width > 100 && info.height > 100, JSON.stringify(info));
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 1, 0xff, 0xc0, 0, 17, 8, 0x01, 0x90, 0x02, 0x58, 3, 0, 0]);
  assert.deepEqual(imageInfo(jpeg), { type: "image/jpeg", width: 600, height: 400 });
  for (const bad of ["<svg xmlns='http://www.w3.org/2000/svg'><script/></svg>", "", "RIFFxxxxWEBPnothing-here-really-long", "\u0089PNG"]) assert.equal(imageInfo(new TextEncoder().encode(bad)), null, bad);
  assert.equal(imageInfo(jpeg.subarray(0, 9)), null, "cut short");
});

test("links", () => {
  for (const good of ["", "page:abc-1", "https://example.com/a?b=c", "mailto:a@example.com"]) assert.equal(isLink(good), true, good);
  for (const bad of ["javascript:alert(1)", "http://example.com", "https://", "https://me:pw@example.com", "//example.com", "mailto:a@example.com?bcc=b@example.com", "data:text/html,x", "https://a.com/\"x"]) assert.equal(isLink(bad), false, bad);
  assert.equal(linkHref("page:p1", "leeds", [page([])], "fr"), "/m/leeds/fr/a");
  assert.equal(linkHref("page:gone", "leeds", [page([])], "en"), null);
});

test("addresses", () => {
  assert.deepEqual(["about", "a-b-2", "fr", "image", "A", "a--b", "-a", "a/b", ""].map(isSlug), [true, true, false, false, false, false, false, false, false]);
  assert.equal(pagePath("x", ""), "/m/x");
  assert.deepEqual(readPath(["fr", "about"]), { lang: "fr", slug: "about" });
  assert.deepEqual(readPath(), { lang: "en", slug: "" });
  assert.equal(readPath(["a", "b"]), null);
  const id = "bfb16bdc-b6c5-49d9-b609-58106c0abcd3";
  assert.deepEqual(readPath(["fr", "model", id]), { lang: "fr", slug: `model/${id}`, model: id });
  for (const path of [["model", "a"], ["model", id, "b"]]) assert.equal(readPath(path), null);
});

test("moving keeps every row", () => {
  const list = ["a", "b", "c"];
  assert.deepEqual(move(list, 1, -1), ["b", "a", "c"]);
  assert.deepEqual(move(list, 1, 1), ["a", "c", "b"]);
  assert.equal(move(list, 0, -1), list);
  assert.equal(move(list, 2, 1), list);
});

test("unfinished pages are named", () => {
  const found = (section, models = 1) => problems(site(page([base(section)])), models).map((p) => p.text);
  const button = { label: both(), to: "" };
  assert.deepEqual(found({ type: "opening", text: both(), layout: "words", image: "", button }), []);
  assert.match(found({ type: "opening", text: both(), layout: "wide", image: "", button })[0], /needs a photo/);
  assert.match(found({ type: "opening", text: both(), layout: "words", image: "", button: { label: both("Go"), to: "page:gone" } })[0], /deleted/);
  assert.match(found({ type: "action", text: both(), tone: "plain", button })[0], /needs a button/);
  assert.match(found({ type: "text", body: both("", "Seulement"), image: "", side: "left", tone: "plain" })[0], /no text/);
  assert.match(found({ type: "models", intro: both(), show: "all", models: [] }, 0)[0], /no models/);
  assert.match(found({ type: "facts", tone: "plain", facts: [{ label: both("Based in"), value: both() }] })[0], /value for every fact/);
  assert.match(problems(site(page([])), 1)[0].text, /empty/);
  assert.match(problems(site(page([{ ...base({ type: "contact" }), heading: both() }])), 1)[0].text, /heading/);
});

test("lost photos are taken out of an old version", () => {
  const photos = withoutLost(base({ type: "photos", layout: "even", photos: [{ image: "a" }, { image: "b" }] }), (id) => id === "b");
  assert.deepEqual(photos.photos, [{ image: "b" }]);
  const opening = withoutLost(base({ type: "opening", layout: "wide", image: "a" }), () => false);
  assert.deepEqual([opening.image, opening.layout], ["", "words"]);
});

test("model cards fill every row, and wide photos get their own", () => {
  assert.deepEqual([0, 1, 5, 7].map(cardRows), [[], [1], [2, 3], [3, 4]]);
  for (let count = 6; count <= 200; count++) {
    const rows = cardRows(count);
    assert.equal(rows.reduce((a, b) => a + b), count);
    assert.ok(rows.every((row) => row === 3 || row === 4), `${count}: ${rows}`);
  }
  const [tall, wide] = [{ width: 2, height: 3 }, { width: 3, height: 2 }];
  assert.deepEqual(photoRows([tall, wide, tall, tall, tall]), [[tall], [wide], [tall, tall], [tall]]);
});
