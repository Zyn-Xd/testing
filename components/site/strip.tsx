"use client";

import { Fragment, useState } from "react";
import { cn } from "@/lib/cn";
import { useLang, useSite } from "../providers";

const items = [["Editorial", "fashion"], ["Commercial", "commercial"], ["Runway", "runway"], ["E-commerce", "look-2"]];

export function Strip() {
  const { t } = useLang();
  const { thumb } = useSite();
  const [still, setStill] = useState(false);
  return (
    <div className="group relative mt-[26px] flex overflow-hidden pt-2.5 pb-[62px]">
      {[0, 1].map((copy) => (
        <div key={copy} aria-hidden className={cn("flex flex-none animate-slide items-center gap-[34px] pr-[34px] font-display text-[clamp(52px,8vw,104px)] leading-none font-extrabold tracking-[-.02em] whitespace-nowrap group-hover:[animation-play-state:paused]", still && "[animation-play-state:paused]")}>
          {items.map(([text, key]) => (
            <Fragment key={key}>
              {t(text)}
              <img src={thumb(key)} alt="" className="h-[.78em] w-[1.9em] max-w-none rounded-full object-cover object-[50%_22%]" />
            </Fragment>
          ))}
        </div>
      ))}
      <button type="button" aria-pressed={still} onClick={() => setStill(!still)} className="absolute right-[max(5vw,20px)] bottom-0 min-h-11 rounded-full bg-ink px-[18px] text-[15px] font-semibold text-page motion-reduce:hidden">
        {t(still ? "Play" : "Pause")}
      </button>
    </div>
  );
}
