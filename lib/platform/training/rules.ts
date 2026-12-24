/* What guides are made of, and the sums about them. Nothing here is loaded from elsewhere, so tests can use it as it is. */

export const states = ["draft", "published", "archived"] as const;
export type State = (typeof states)[number];
export const stateNames: Record<State, string> = { draft: "Draft", published: "Published", archived: "Archived" };

export const kinds = ["heading", "words", "list", "tip", "picture", "link", "checklist"] as const;
export type Kind = (typeof kinds)[number];
export const kindNames: Record<Kind, string> = { heading: "Heading", words: "Words", list: "List", tip: "Tip", picture: "Picture", link: "Link", checklist: "Checklist" };

export const MOST = { guides: 100, lessons: 40, blocks: 60, questions: 20, answers: 6, items: 40, pictures: 200 } as const;

export type Guide = { id: string; title: string; summary: string; state: State; every_new: 0 | 1; every_days: number | null; updated_at: number };
export type Lesson = { id: string; guide_id: string; title: string; changed_at: number };
export type Block = { id: string; kind: Kind; body: string; url: string };
export type Answer = { id: string; body: string; is_right: 0 | 1; why: string };
export type Question = { id: string; ask: string; several: 0 | 1; why: string; answers: Answer[] };
/** A question as it goes to the browser before it's answered: nothing says which answers are right. */
export type Asked = { id: string; ask: string; several: 0 | 1; answers: { id: string; body: string }[] };
export const asAsked = ({ id, ask, several, answers }: Question): Asked => ({ id, ask, several, answers: answers.map((a) => ({ id: a.id, body: a.body })) });

/** One item to a line. Bullets people paste in are taken off, and so are empty lines and repeats. */
export const itemsOf = (body: string) => [...new Set(body.split("\n").map((line) => line.replace(/^\s*(?:[-*•–]|\d+[.)])\s+/, "").trim()).filter(Boolean))];

/** A web address someone may be sent to, tidied, or null. Only ordinary web pages, and none with a name and password in it. */
export function webAddress(value: string) {
  const full = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  if (/\s/.test(full) || !URL.canParse(full)) return null;
  const url = new URL(full);
  return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") && !url.username && !url.password ? url.href : null;
}

export type Marked = { id: string; right: boolean; why: string; answers: { id: string; chosen: boolean; right: boolean; why: string }[] };
/** Marks what was ticked. A question counts when every right answer is ticked and no wrong one. */
export function mark(questions: Question[], ticked: string[]): { marked: Marked[]; right: number; of: number } {
  const on = new Set(ticked);
  const marked = questions.map(({ id, why, answers }) => ({ id, why, right: answers.every((a) => on.has(a.id) === (a.is_right === 1)), answers: answers.map((a) => ({ id: a.id, chosen: on.has(a.id), right: a.is_right === 1, why: a.why })) }));
  return { marked, right: marked.filter((one) => one.right).length, of: marked.length };
}

export type Reach = { finish_by: string | null; finished_at: number | null; lessons: number; read: number; changed: number };
export const reaches = ["finished", "changed", "late", "started", "new"] as const;
export type ReachState = (typeof reaches)[number];
export const reachNames: Record<ReachState, string> = { finished: "Finished", changed: "Changed since", late: "Past the day", started: "Started", new: "Not started" };
/** Where someone is with a guide. Finishing is never undone: a guide edited later only says so. */
export function reachOf({ finish_by, finished_at, read, lessons, changed }: Reach, today: string): ReachState {
  if (finished_at !== null) return changed > 0 || read < lessons ? "changed" : "finished";
  if (finish_by !== null && finish_by < today) return "late";
  return read > 0 ? "started" : "new";
}

export const areas = ["runway", "posing", "acting", "language", "skill"] as const;
export type Area = (typeof areas)[number];
export const areaNames: Record<Area, string> = { runway: "Runway", posing: "Posing", acting: "Acting", language: "Language", skill: "Skill" };
export const levelNames = ["Just starting", "Learning", "Confident", "Strong", "Expert"] as const;

export type LevelRow = { id: string; area: Area; name: string; level: number; set_on: string };
export type Level = { key: string; area: Area; name: string; now: LevelRow; before: LevelRow[] };
/** Puts each thing's levels together. The newest is what counts now, and the rest is how it got there, newest first. */
export function levelsOf(rows: LevelRow[]): Level[] {
  const found = new Map<string, LevelRow[]>();
  for (const row of [...rows].sort((a, b) => b.set_on.localeCompare(a.set_on))) {
    const key = `${row.area}:${row.name.toLowerCase()}`;
    found.set(key, [...(found.get(key) ?? []), row]);
  }
  return [...found].map(([key, [now, ...before]]) => ({ key, area: now.area, name: now.name, now, before })).sort((a, b) => areas.indexOf(a.area) - areas.indexOf(b.area) || a.name.localeCompare(b.name));
}
