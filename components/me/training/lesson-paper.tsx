import type { ComponentProps, ReactNode } from "react";
import { PrintStyle } from "@/components/studio/money/print";
import { PrintButton } from "@/components/studio/print-button";
import { Blocks } from "./blocks";

/** One lesson as a page to read or print. Its questions, if there are any, go inside. */
export const LessonPaper = ({ guide, title, place, children, ...blocks }: { guide: string; title: string; place: string; children?: ReactNode } & ComponentProps<typeof Blocks>) => (
  <>
    <PrintStyle />
    <article id="paper" className="rounded-[14px] border border-line bg-field p-5 sm:p-8">
      <p className="text-soft">{`${guide}, ${place.toLowerCase()}`}</p>
      <h1 className="mt-1 mb-6 text-[34px] wrap-anywhere">{title}</h1>
      <Blocks {...blocks} />
      {children && <section aria-label="Questions" className="mt-9 border-t border-line pt-6"><h2 className="mb-4 text-2xl">Questions</h2>{children}</section>}
    </article>
    <div className="mt-4 print:hidden"><PrintButton quiet small /></div>
  </>
);
