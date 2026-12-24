"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

const press = "grid size-12 place-content-center rounded-(--button-corner) border-2 border-current disabled:opacity-30";

/** Photos in a row that slides sideways: by touch, with the arrow keys, or with the two buttons. Without JavaScript it still slides, only the buttons are missing. */
export function Slides({ heading, label, back, on, children }: { heading: ReactNode; label: string; back: string; on: string; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  // Null until the page is ready: which buttons can do something depends on the visitor's screen.
  const [ends, setEnds] = useState<{ start: boolean; end: boolean } | null>(null);
  useEffect(() => {
    const box = row.current;
    if (!box) return;
    const look = () => setEnds({ start: box.scrollLeft < 8, end: box.scrollLeft + box.clientWidth > box.scrollWidth - 8 });
    look();
    const resized = new ResizeObserver(look);
    resized.observe(box);
    if (box.firstElementChild) resized.observe(box.firstElementChild);
    box.addEventListener("scroll", look, { passive: true });
    return () => { resized.disconnect(); box.removeEventListener("scroll", look); };
  }, []);
  const go = (way: 1 | -1) => {
    const box = row.current;
    if (!box) return;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollBy({ left: way * box.clientWidth * 0.8, behavior: smooth ? "smooth" : "auto" });
  };
  const needed = ends && !(ends.start && ends.end);
  return (
    <>
      <div className="mb-9 flex flex-wrap items-end justify-between gap-6">
        {heading}
        {needed && (
          <div className="ml-auto flex gap-2">
            <button type="button" aria-label={back} disabled={ends.start} onClick={() => go(-1)} className={press}><Arrow way="back" /></button>
            <button type="button" aria-label={on} disabled={ends.end} onClick={() => go(1)} className={press}><Arrow way="on" /></button>
          </div>
        )}
      </div>
      <div ref={row} role="region" aria-label={label} tabIndex={0} className="slides"><ul>{children}</ul></div>
    </>
  );
}
const Arrow = ({ way }: { way: "back" | "on" }) => <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className={way === "back" ? "rotate-180" : undefined}><path d="M2 10h15M11 4l6 6-6 6" /></svg>;
