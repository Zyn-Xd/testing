import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Enter } from "../ui/motion";

const tones = {
  page: "",
  sky: "m-3 rounded-[44px] bg-sky text-plum [--ink:var(--color-plum)] [--line:#7f9db3] [--soft:#4c3a4b]",
  plum: "m-3 rounded-[44px] bg-plum text-white",
  red: "m-3 rounded-[44px] bg-red text-plum",
};

export function Section({ id, tone = "page", className, children }: { id: string; tone?: keyof typeof tones; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn("gutter py-[clamp(56px,8vw,112px)]", tones[tone])}>
      <div className={cn("mx-auto max-w-[1240px]", className)}>{children}</div>
    </section>
  );
}

export const Heading = ({ children, className }: { children: ReactNode; className?: string }) => <Enter as="h2" className={className}>{children}</Enter>;

/** A heading with a short line beside it. */
export function SectionHead({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-x-15 gap-y-[18px]">
      <Heading>{title}</Heading>
      {note && <p className="max-w-[40ch] text-soft">{note}</p>}
      {children}
    </div>
  );
}
export const twoColumns = "grid gap-x-[7vw] gap-y-10 sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]";
