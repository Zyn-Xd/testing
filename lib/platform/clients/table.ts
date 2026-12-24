import { Refuse } from "../../server/http";
import { type Line, readCsv } from "./csv";

export const MOST_ROWS = 1000;
const MOST_LETTERS = 500_000;

/** One line of a file that is about to be imported. `detail` is what the preview shows beside the name. */
export type Checked = { line: number; name: string; email: string; detail: string; problems: string[]; like: string | null };
/** How the file's columns were understood, for someone to correct. `as` is empty for a column that isn't used, and `missing` names the one that has to be there. */
export type Matching = { headings: { name: string; sample: string; as: string }[]; choices: [key: string, name: string][]; missing: string | null };
export type Preview = Matching & { rows: Checked[]; ignored: string[]; noMoney: boolean };
type Options<C extends string> = {
  /** The column every row needs. */
  must?: C;
  /** What each heading is, chosen by someone, or an empty list to guess and say what is missing. Without it a file that can't be understood is refused. */
  matched?: unknown;
  /** Columns this person can't choose. */
  hidden?: readonly C[];
};

/** Reads a spreadsheet's headings and rows. `headings` turns a heading in small letters into a column; `columns` has the columns' own names. */
export function readTable<C extends string>(file: unknown, headings: Map<string, C>, columns: Record<C, string>, noun: string, { must = "name" as C, matched, hidden = [] }: Options<C> = {}) {
  if (typeof file !== "string" || !file.trim()) throw new Refuse(400, "The file is empty.");
  if (file.length > MOST_LETTERS) throw new Refuse(413, "The file is too big. Split it and import the parts one at a time.");
  const lines = readCsv(file);
  if (!lines) throw new Refuse(400, "The file has an opening quote mark that is never closed.");
  const [top, ...body] = lines;
  if (!body.length) throw new Refuse(400, `The file needs a first line of headings and at least one ${noun} under it.`);
  if (body.length > MOST_ROWS) throw new Refuse(400, `The file has ${body.length} rows. Import up to ${MOST_ROWS} at a time.`);
  const guess = (heading: string) => headings.get(heading.toLowerCase()) ?? headings.get(heading.toLowerCase().replace(/\s*\([a-z]{3}\)$/, "")); // "Fees (GBP)" is Fees.
  const chosen = Array.isArray(matched) && matched.length ? matched : null;
  if (chosen && chosen.length !== top.cells.length) throw new Refuse(400, "The columns don’t match the file. Choose it again.");
  const guesses = top.cells.map(guess);
  const found = chosen
    ? chosen.map((as) => (Object.keys(columns) as C[]).find((key) => key === as))
    : guesses.map((key, i) => (Array.isArray(matched) && guesses.indexOf(key) !== i ? undefined : key)); // The first of two is used, and someone can choose the other.
  const missing = found.includes(must) ? null : columns[must];
  if (missing && !Array.isArray(matched)) throw new Refuse(400, `The file needs a column called ${missing}.`);
  const twice = found.find((key, i) => key && found.indexOf(key) !== i);
  if (twice) throw new Refuse(400, `The file has two columns for ${columns[twice]}. Take one out.`);
  const matching: Matching = {
    headings: top.cells.map((name, i) => ({ name: name.slice(0, 60), sample: (body.find(({ cells }) => cells[i])?.cells[i] ?? "").slice(0, 60), as: found[i] ?? "" })),
    choices: (Object.entries(columns) as [C, string][]).filter(([key]) => !hidden.includes(key)),
    missing,
  };
  return {
    found, matching,
    ignored: top.cells.filter((heading, i) => heading && !found[i]).map((heading) => heading.slice(0, 60)),
    rows: (missing ? [] : body).map(({ line, cells }: Line) => ({
      line,
      raw: Object.fromEntries(found.flatMap((key, i) => (key ? [[key, cells[i] ?? ""]] : []))) as Partial<Record<C, string>>,
      problems: cells.slice(found.length).some(Boolean) ? ["This row has more columns than there are headings."] : [],
    })),
  };
}
