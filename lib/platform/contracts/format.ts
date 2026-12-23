/*
 * The small text format contracts are written in. It is read into plain data and drawn as React elements, so nothing
 * anyone types can become HTML. This file imports nothing, so tests can run it as it is.
 *
 *   # Heading   ## Smaller heading   - list item   1. numbered item   **bold**   {named_blank}
 *
 * An empty line starts a new paragraph. A backslash makes the next mark ordinary text.
 */
export type Part = { kind: "text"; text: string; bold: boolean } | { kind: "blank"; name: string; bold: boolean };
export type Block = { kind: "heading"; level: 1 | 2; parts: Part[] } | { kind: "paragraph"; lines: Part[][] } | { kind: "list"; numbered: boolean; start: number; items: Part[][] };
export type Values = Record<string, string>;

const marks = () => /\\([\\*{}#.-])|(\*\*)|\{([a-z][a-z0-9_]{0,39})\}/g;

/** Same line endings everywhere, and no invisible characters that could make text read differently from what is stored. */
export const cleanText = (text: string) => text.replace(/\r\n?/g, "\n").replace(/\t/g, " ").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g, "");

function readLine(line: string): Part[] {
  const found = [...line.matchAll(marks())];
  let stars = found.filter((m) => m[2]).length;
  if (stars % 2) stars--; // A lone ** is just text.
  const parts: Part[] = [];
  let bold = false;
  let from = 0;
  const add = (text: string) => {
    const last = parts.at(-1);
    if (!text) return;
    if (last?.kind === "text" && last.bold === bold) last.text += text;
    else parts.push({ kind: "text", text, bold });
  };
  for (const mark of found) {
    add(line.slice(from, mark.index));
    from = mark.index + mark[0].length;
    if (mark[1]) add(mark[1]);
    else if (mark[3]) parts.push({ kind: "blank", name: mark[3], bold });
    else if (stars-- > 0) bold = !bold;
    else add("**");
  }
  add(line.slice(from));
  return parts;
}

export function readText(text: string): Block[] {
  const blocks: Block[] = [];
  let open = false; // Whether the next line can join the last block.
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const last = open ? blocks.at(-1) : undefined;
    open = Boolean(line);
    if (!line) continue;
    const heading = /^(##?) +(.+)$/.exec(line);
    const item = /^(?:-|(\d{1,3})\.) +(.+)$/.exec(line);
    if (heading) {
      blocks.push({ kind: "heading", level: heading[1].length === 1 ? 1 : 2, parts: readLine(heading[2]) });
      open = false;
    } else if (item) {
      const numbered = item[1] !== undefined;
      if (last?.kind === "list" && last.numbered === numbered) last.items.push(readLine(item[2]));
      else blocks.push({ kind: "list", numbered, start: numbered ? Number(item[1]) : 1, items: [readLine(item[2])] });
    } else if (last?.kind === "paragraph") last.lines.push(readLine(line));
    else blocks.push({ kind: "paragraph", lines: [readLine(line)] });
  }
  return blocks;
}

/** The blanks in a text, once each, in order. */
export const blanksIn = (text: string) => [...new Set([...text.matchAll(marks())].flatMap((m) => (m[3] ? [m[3]] : [])))];
export const emptyBlanks = (text: string, values: Values) => blanksIn(text).filter((name) => !own(values, name));
/** Curly brackets that aren't a proper blank, such as {Client Name}. */
export const badBlanks = (text: string) => [...new Set(text.replace(marks(), " ").match(/\{[^{}\n]{0,60}\}?|\}/g) ?? [])];

/** What someone typed for a blank, on one line. */
export const cleanValue = (value: string) => cleanText(value).replace(/\s+/g, " ").trim();
/** Makes a value safe to put in the text: its own stars, brackets and dashes stay as they were typed. */
const plain = (value: string) => value.replace(/[\\*{}#]/g, "\\$&").replace(/^-/, "\\-").replace(/^(\d{1,3})\. /, "$1\\. ");
const own = (values: Values, name: string) => (Object.hasOwn(values, name) ? values[name] : "");
/** Puts the values in. Blanks without one stay as they are. */
export const fillText = (text: string, values: Values) => text.replace(marks(), (all, _mark, _stars, name) => (name && own(values, name) ? plain(own(values, name)) : all));
/** The exact text that is sent, fingerprinted and signed. The title is part of it. */
export const finalText = (title: string, body: string, values: Values) => `# ${plain(title)}\n\n${fillText(body, values).trim()}\n`;

const moneyWords = new Set(["fee", "fees", "price", "prices", "rate", "rates", "amount", "cost", "costs", "payment", "deposit", "budget", "commission"]);
/** Blanks that hold money, told by their name: {model_fee}, {day_rate}, {deposit}. */
export const isFeeBlank = (name: string) => name.split("_").some((word) => moneyWords.has(word));
export const hasFees = (text: string, values: Values) => blanksIn(text).some((name) => isFeeBlank(name) && own(values, name));
/** Whether the words themselves seem to give an amount. Only used to remind people about the fees setting. */
export const mentionsMoney = (text: string) => /[£$€]\s?\d|\d\s?(?:pounds|euros|dollars|GBP|EUR|USD)\b/i.test(text);
export const blankLabel = (name: string) => name[0].toUpperCase() + name.slice(1).replaceAll("_", " ");
