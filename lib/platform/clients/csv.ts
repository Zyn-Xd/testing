import { cell } from "../../admin/csv.ts";

/** Starts with a byte order mark, so Excel reads accents correctly. */
export const writeCsv = (rows: (string | number)[][]) => `\ufeff${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;

export type Line = { line: number; cells: string[] };

/** Reads commas, semicolons or tabs, whichever the first line uses. `line` is where the row starts in the file. Null when a quote is never closed. */
export function readCsv(input: string): Line[] | null {
  const text = input.replace(/^\ufeff/, "");
  const top = (text.match(/^.*\S.*$/m)?.[0] ?? "").replace(/"[^"]*"/g, "");
  const comma = [",", ";", "\t"].reduce((best, mark) => (top.split(mark).length > top.split(best).length ? mark : best));
  const rows: Line[] = [];
  let cells: string[] = [];
  let value = "";
  let quoted = false;
  let line = 1;
  let start = 1;
  const endRow = () => {
    cells.push(value);
    if (cells.some((c) => c.trim())) rows.push({ line: start, cells: cells.map(plain) });
    cells = [];
    value = "";
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const newLine = c === "\n" || (c === "\r" && text[i + 1] !== "\n");
    if (newLine) line++;
    if (quoted) {
      if (c !== '"') value += c;
      else if (text[i + 1] === '"') value += text[++i];
      else quoted = false;
    } else if (c === '"' && !value.trim()) {
      quoted = true;
      value = "";
    } else if (c === comma) {
      cells.push(value);
      value = "";
    } else if (newLine) {
      endRow();
      start = line;
    } else if (c !== "\r") value += c;
  }
  endRow();
  return quoted ? null : rows;
}

/** Takes off the apostrophe our own export adds in front of text that looks like a formula. */
const plain = (value: string) => value.trim().replace(/^'(?=\s*[=+\-@])/, "").trim();

/** A spreadsheet to download. It's never kept by the browser, because it can hold private details. */
export const csvFile = (csv: string, name: string) =>
  new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}.csv"`, "cache-control": "no-store" } });
