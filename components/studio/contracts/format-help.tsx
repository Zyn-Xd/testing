import { knownBlanks } from "@/lib/platform/contracts/blanks";

const rows = [["# Heading", "A heading"], ["## Smaller heading", "A smaller heading"], ["- Item", "A list"], ["1. Item", "A numbered list"], ["**word**", "Bold"], ["{client_name}", "A blank to fill in"], ["\\*", "A star that stays a star"]];

export const FormatHelp = () => (
  <details className="rounded-[20px] border-2 border-line px-5 py-2">
    <summary className="min-h-11 content-center font-semibold">How to lay out the text</summary>
    <dl className="my-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">{rows.map(([mark, means]) => <div key={mark} className="contents"><dt><code>{mark}</code></dt><dd>{means}</dd></div>)}</dl>
    <p className="mb-3">Leave an empty line between paragraphs. A blank can have any name in small letters, such as <code>{"{place}"}</code>. A blank with a word like fee, rate, price, payment or deposit in its name counts as a fee.</p>
    <p className="mb-3">These are filled from your records: {knownBlanks.map((name, i) => <span key={name}>{i > 0 && ", "}<code>{`{${name}}`}</code></span>)}.</p>
  </details>
);
