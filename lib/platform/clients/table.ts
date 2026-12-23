import { Refuse } from "../../server/http";
import { type Line, readCsv } from "./csv";

export const MOST_ROWS = 1000;
const MOST_LETTERS = 500_000;

/** One line of a file that is about to be imported. `detail` is what the preview shows beside the name. */
export type Checked = { line: number; name: string; email: string; detail: string; problems: string[]; like: string | null };
export type Preview = { rows: Checked[]; ignored: string[]; noMoney: boolean };

/** Reads a spreadsheet's headings and rows. `headings` turns a heading in small letters into a column; `columns` has the columns' own names. */
export function readTable<C extends string>(file: unknown, headings: Map<string, C>, columns: Record<C, string>, noun: string) {
  if (typeof file !== "string" || !file.trim()) throw new Refuse(400, "The file is empty.");
  if (file.length > MOST_LETTERS) throw new Refuse(413, "The file is too big. Split it and import the parts one at a time.");
  const lines = readCsv(file);
  if (!lines) throw new Refuse(400, "The file has an opening quote mark that is never closed.");
  const [top, ...body] = lines;
  if (!body.length) throw new Refuse(400, `The file needs a first line of headings and at least one ${noun} under it.`);
  if (body.length > MOST_ROWS) throw new Refuse(400, `The file has ${body.length} rows. Import up to ${MOST_ROWS} at a time.`);
  const found = top.cells.map((heading) => headings.get(heading.toLowerCase()));
  if (!found.includes("name" as C)) throw new Refuse(400, "The file needs a column called Name.");
  const twice = found.find((key, i) => key && found.indexOf(key) !== i);
  if (twice) throw new Refuse(400, `The file has two columns for ${columns[twice]}. Take one out.`);
  return {
    found,
    ignored: top.cells.filter((heading, i) => heading && !found[i]).map((heading) => heading.slice(0, 60)),
    rows: body.map(({ line, cells }: Line) => ({
      line,
      raw: Object.fromEntries(found.flatMap((key, i) => (key ? [[key, cells[i] ?? ""]] : []))) as Partial<Record<C, string>>,
      problems: cells.slice(found.length).some(Boolean) ? ["This row has more columns than there are headings."] : [],
    })),
  };
}
