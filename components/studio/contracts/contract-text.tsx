import { Fragment } from "react";
import { cn } from "@/lib/cn";
import { blankLabel, type Part, readText, type Values } from "@/lib/platform/contracts/format";

const none: Values = {};

function Line({ parts, values }: { parts: Part[]; values: Values }) {
  return parts.map((part, i) => {
    const filled = part.kind === "blank" && Object.hasOwn(values, part.name) ? values[part.name] : "";
    const shown = part.kind === "text" || filled ? <>{part.kind === "text" ? part.text : filled}</> : <mark className="rounded-md bg-[light-dark(#fdeccb,#46330f)] px-1.5 text-[light-dark(#6b4300,#ffdc9a)]">{blankLabel(part.name)}</mark>;
    return part.bold ? <strong key={i}>{shown}</strong> : <Fragment key={i}>{shown}</Fragment>;
  });
}

/** Draws a contract's text as ordinary elements. Blanks with no value stand out. */
export function ContractText({ text, values = none, className }: { text: string; values?: Values; className?: string }) {
  return (
    <div className={cn("grid gap-4 [overflow-wrap:anywhere] [&_p]:max-w-none", className)}>
      {readText(text).map((block, i) => {
        if (block.kind === "heading") {
          const Heading = block.level === 1 ? "h2" : "h3";
          return <Heading key={i} className={block.level === 1 ? "text-4xl" : "mt-2 text-2xl"}><Line parts={block.parts} values={values} /></Heading>;
        }
        if (block.kind === "paragraph") return <p key={i}>{block.lines.map((parts, n) => <Fragment key={n}>{n > 0 && <br />}<Line parts={parts} values={values} /></Fragment>)}</p>;
        const items = block.items.map((parts, n) => <li key={n}><Line parts={parts} values={values} /></li>);
        return block.numbered ? <ol key={i} start={block.start} className="grid list-decimal gap-1.5 pl-7">{items}</ol> : <ul key={i} className="grid list-disc gap-1.5 pl-7">{items}</ul>;
      })}
    </div>
  );
}
