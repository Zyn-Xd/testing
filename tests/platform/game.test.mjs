import assert from "node:assert/strict";
import { test } from "node:test";
import { colourIds, items, patternIds, slots } from "../../lib/game/clothes.ts";
import { judge, MOST_DRESS, MOST_WALK, starsOf, sum, totalOf } from "../../lib/game/judge.ts";
import { firstLook, missing, readLook, surprise, takeOff, wear, writeLook } from "../../lib/game/look.ts";
import { emptySave, readSaved } from "../../lib/game/saved.ts";
import { armOf, frameOf, legOf, poseFor, standing, stepping } from "../../lib/game/shape.ts";
import { showOfDay, shows } from "../../lib/game/shows.ts";
import { beatAt, countOf, lastsFor, moves, newScore, paces, passBy, planWalk, press, walkPoints } from "../../lib/game/walk.ts";

/** The same numbers every time, so a failure can be looked at again. */
const chance = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const on = (look, id, colour = "black", pattern = "plain") => wear(look, { id, colour, pattern });
const secondsOf = (cue, pace) => (cue.beat * 60) / paces[pace].bpm;

test("the wardrobe has a choice in every place, and no two things share an id", () => {
  assert.equal(new Set(items.map(({ id }) => id)).size, items.length);
  for (const slot of slots) assert.ok(items.filter((item) => item.slot === slot).length >= 6, slot);
});

test("a dress takes the place of a top and bottom, and the other way round", () => {
  let look = on(on(firstLook, "tee"), "jeans");
  assert.equal(missing(look), "shoes");
  look = on(look, "slip");
  assert.deepEqual(Object.keys(look.wears), ["dress"]);
  look = on(look, "jeans");
  assert.deepEqual(Object.keys(look.wears), ["bottom"]);
  assert.equal(missing(look), "a top, and shoes");
  assert.equal(missing(firstLook), "a dress, or a top and bottom, and shoes");
  assert.equal(missing(on(on(look, "tee"), "heels")), "");
  assert.deepEqual(takeOff(look, "bottom").wears, {});
  assert.equal(on(firstLook, "nothing"), firstLook);
});

test("a look survives being written down, and nonsense is left out", () => {
  const random = chance(5);
  for (let i = 0; i < 60; i++) {
    const look = surprise(firstLook, random);
    assert.equal(missing(look), "", "a chance outfit is always ready to go");
    assert.deepEqual(readLook(writeLook(look)), look);
  }
  assert.deepEqual(readLook("3.1.0.1~tee.black.plain~cape.black.plain~jeans.beige.plain~heels.red.tartan~x").wears, { top: { id: "tee", colour: "black", pattern: "plain" } });
  for (const bad of ["", "tee.black.plain", "9.1.0.1", "3.1.0", "-1.0.0.0", "1.5.0.x", null, 4, "3.1.0.1~".repeat(200)]) assert.equal(readLook(bad), null, String(bad));
});

test("every show can be won, and none is won by accident", () => {
  for (const show of shows) {
    // Climbs from chance outfits by changing one thing at a time, as a player would.
    let best = null;
    for (let seed = 1; seed < 7 && best?.points !== MOST_DRESS; seed++) {
      let look = surprise(firstLook, chance(seed * 99));
      let points = sum(judge(look, show));
      for (let better = true; better && points < MOST_DRESS; ) {
        better = false;
        const tries = [...items.flatMap((item) => ["black", "red", "blue", "pink"].map((colour) => on(look, item.id, colour))), ...Object.values(look.wears).flatMap((worn) => [...colourIds.map((colour) => wear(look, { ...worn, colour })), ...patternIds.map((pattern) => wear(look, { ...worn, pattern }))]), ...slots.map((slot) => takeOff(look, slot))].filter((one) => missing(one) === "");
        for (const one of tries) { const now = sum(judge(one, show)); if (now > points) { [look, points, better] = [one, now, true]; } }
      }
      if (!best || points > best.points) best = { look, points };
    }
    assert.ok(best.points >= MOST_DRESS - 1, `${show.id}: ${best.points} with ${writeLook(best.look)}`);
    const random = chance(11);
    const average = Array.from({ length: 80 }, () => sum(judge(surprise(firstLook, random), show))).reduce((a, b) => a + b) / 80;
    assert.ok(average < 38, `${show.id}: ${average} on average by chance`);
  }
});

test("the client says why", () => {
  const rain = shows.find(({ id }) => id === "rain");
  const marks = (look) => Object.fromEntries(judge(look, rain).map(({ name, points, why }) => [name, `${points} ${why}`]));
  const dry = marks(on(on(on(on(on(firstLook, "roll-neck", "black"), "jeans", "black"), "raincoat", "yellow"), "wellies", "red"), "tote", "orange"));
  assert.deepEqual(dry, { Weather: "10 Right for the weather.", Occasion: "10 Dressed for the occasion.", Colours: "10 Warm colours, as they asked.", "Goes together": "10 It all goes together.", "Their wish": "10 Two pieces that keep the rain out: yes." });
  const wet = marks(on(on(firstLook, "slip", "teal"), "heels", "teal"));
  assert.match(wet.Weather, /^1 They’d freeze/);
  assert.match(wet.Occasion, /Too dressed up/);
  assert.match(wet.Colours, /^0 They asked for warm colours, and there are none/);
  assert.match(wet["Goes together"], /finishing touch/);
  assert.match(wet["Their wish"], /0 of 2/);
  assert.deepEqual([totalOf(50, 50), totalOf(50, null), starsOf(0), starsOf(100), starsOf(41)], [100, 100, 1, 5, 3]);
});

test("a walk on the beat gets everything, at every pace", () => {
  for (const pace of Object.keys(paces)) {
    const cues = planWalk(chance(3));
    assert.equal(cues.filter(({ move }) => move !== "step").length, 4);
    assert.ok(cues.every(({ move }, i) => moves.includes(move) && (!i || cues[i].beat > cues[i - 1].beat)));
    let score = newScore(cues);
    for (const cue of cues) { const made = press(score, cues, cue.move, secondsOf(cue, pace) + 0.02, pace); assert.equal(made.grade, "perfect"); score = made.score; }
    assert.deepEqual([walkPoints(score), score.best, countOf(score, "miss")], [MOST_WALK, cues.length, 0]);
    assert.ok(beatAt(lastsFor(pace), pace) > cues.at(-1).beat + 1);
  }
});

test("late, wrong and missing steps cost points, and hammering the button doesn't pay", () => {
  const cues = planWalk(chance(8));
  const first = secondsOf(cues[0], "steady");
  assert.equal(press(newScore(cues), cues, "step", first + 0.15, "steady").grade, "good");
  assert.equal(press(newScore(cues), cues, "up", first, "steady").grade, "miss");
  const stray = press(newScore(cues), cues, "step", first - 1, "steady");
  assert.deepEqual([stray.grade, stray.score.stray], [null, 1]);
  const late = passBy(newScore(cues), cues, first + 0.5, "steady");
  assert.equal(late.grades[0], "miss");
  assert.equal(passBy(late, cues, first + 0.5, "steady"), late, "each is only missed once");
  assert.equal(walkPoints(passBy(newScore(cues), cues, 999, "steady")), 0);
  let score = newScore(cues);
  for (let t = 0; t < lastsFor("steady"); t += 0.09) score = press(passBy(score, cues, t, "steady"), cues, "step", t, "steady").score;
  assert.ok(walkPoints(score) < 10, `${walkPoints(score)} for hammering`);
});

test("the figure stays on its feet in every pose and build", () => {
  for (const build of [0.92, 1, 1.28]) for (const pose of [standing, poseFor("hip"), poseFor("out"), poseFor("up"), ...Array.from({ length: 9 }, (_, i) => stepping(i / 4))]) {
    const frame = frameOf(build);
    assert.ok(Math.min(...pose.lift) === 0, "one foot is always down");
    const feet = [0, 1].map((which) => legOf(pose, frame, which)[2]);
    assert.ok(Math.max(...feet.map(([, y]) => y)) > 800 && feet.every(([x]) => x > 130 && x < 270));
    assert.ok([0, 1].flatMap((which) => armOf(pose, frame, which)).flat().every(Number.isFinite));
  }
});

test("what's saved is read back, whatever state it's in", () => {
  for (const bad of [null, "", "{", "[]", "4", "null", '{"best":4,"book":{},"pace":"mad"}']) assert.deepEqual(readSaved(bad), emptySave, String(bad));
  const look = writeLook(surprise(firstLook, chance(2)));
  const book = [{ id: "1", name: "Mine", look, show: "rain", total: 80 }, { id: "2", name: "Old", look: "gone", show: null, total: null }, { id: "3", name: "x".repeat(90), look, show: "gone", total: 900 }, null];
  const saved = readSaved(JSON.stringify({ best: { rain: 70, gone: 90, snow: 101 }, book, pace: "quick", sound: false, last: look }));
  assert.deepEqual({ ...saved, book: saved.book.map(({ id, show, total, name }) => [id, show, total, name.length]) }, { best: { rain: 70 }, book: [["1", "rain", 80, 4], ["3", null, null, 40]], pace: "quick", sound: false, last: look });
});

test("everyone gets the same show on the same day, and a new one the next", () => {
  assert.equal(showOfDay("2027-03-01"), showOfDay("2027-03-01"));
  assert.notEqual(showOfDay("2027-03-01").id, showOfDay("2027-03-02").id);
  assert.equal(new Set(Array.from({ length: 12 }, (_, i) => showOfDay(`2027-03-${String(i + 1).padStart(2, "0")}`).id)).size, shows.length);
});
