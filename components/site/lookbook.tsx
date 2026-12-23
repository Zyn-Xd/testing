"use client";

import { type MouseEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { lookbook } from "@/lib/photos";
import { useLang } from "../providers";
import { ArrowButton } from "../ui/button";
import { scrollStyle } from "../ui/motion";
import { PhotoCard } from "./photo-card";
import { Heading } from "./section";

const filters = [["all", "All"], ["studio", "Studio"], ["out", "On location"]] as const;

export function Lookbook() {
  const { t } = useLang();
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("all");
  const [place, setPlace] = useState({ start: true, end: false, shown: 0.4 });
  const [dragging, setDragging] = useState(false);
  const reel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const looks = lookbook.filter((s) => filter === "all" || s.place === filter);

  const measure = useCallback(() => {
    const el = reel.current;
    if (!el) return;
    const room = el.scrollWidth - el.clientWidth;
    const part = el.clientWidth / el.scrollWidth;
    setPlace({ start: el.scrollLeft < 4, end: el.scrollLeft > room - 4, shown: Math.min(1, part + (1 - part) * (el.scrollLeft / (room || 1))) });
  }, []);

  useEffect(() => {
    if (!reel.current) return;
    const watch = new ResizeObserver(measure);
    watch.observe(reel.current);
    return () => watch.disconnect();
  }, [measure]);
  useEffect(() => {
    reel.current?.scrollTo({ left: 0 });
    measure();
  }, [filter, measure]);

  const go = (by: number) => {
    const [a, b] = reel.current?.children ?? [];
    if (a instanceof HTMLElement && b instanceof HTMLElement) reel.current?.scrollBy({ left: by * (b.offsetLeft - a.offsetLeft) * (innerWidth > 900 ? 2 : 1), behavior: scrollStyle() });
  };

  // Dragging is for the mouse. Touch already scrolls by itself.
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button) return;
    drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, moved: false };
    const move = (e: globalThis.PointerEvent) => {
      const from = drag.current;
      if (!from || !reel.current) return;
      if (!from.moved && Math.abs(e.clientX - from.x) > 6) {
        from.moved = true;
        setDragging(true);
      }
      if (from.moved) reel.current.scrollLeft = from.left - (e.clientX - from.x);
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      setDragging(false);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };
  const ignoreClickAfterDrag = (event: MouseEvent) => {
    if (drag.current?.moved) {
      event.preventDefault();
      event.stopPropagation();
    }
    drag.current = null;
  };

  return (
    <section id="look" className="pb-[clamp(56px,8vw,112px)]">
      <div className="wide-gutter mb-10 flex flex-wrap items-center gap-x-[26px] gap-y-[18px]">
        <Heading className="mr-auto">{t("Lookbook")}</Heading>
        <div role="group" aria-label={t("Show")} className="flex flex-wrap gap-2">
          {filters.map(([key, text]) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className="min-h-[46px] rounded-full border-2 border-line px-5 text-base font-semibold transition-colors hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-page">
              {t(text)}
            </button>
          ))}
        </div>
        <div className="flex gap-2.5">
          <ArrowButton to="left" aria-label={t("Previous photos")} disabled={place.start} onClick={() => go(-1)} />
          <ArrowButton to="right" aria-label={t("Next photos")} disabled={place.end} onClick={() => go(1)} />
        </div>
      </div>
      <div
        ref={reel}
        tabIndex={0}
        role="group"
        aria-label={t("Lookbook photos, scroll sideways")}
        onScroll={measure}
        onPointerDown={down}
        onClickCapture={ignoreClickAfterDrag}
        className={cn("wide-gutter flex gap-[18px] overflow-x-auto pt-1.5 pb-[22px] [scroll-padding-inline:max(5vw,20px,calc(50vw-620px))] [scrollbar-width:none]", dragging ? "cursor-grabbing select-none" : "cursor-grab snap-x snap-mandatory")}
      >
        {looks.map((slot, i) => (
          <PhotoCard key={slot.key} slot={slot} order={i} shape="aspect-3/4" sizes="(max-width:520px) 68vw, 27vw" className="w-[68vw] flex-none snap-start even:pt-7 sm:w-[clamp(230px,27vw,350px)] sm:even:pt-[54px]" />
        ))}
      </div>
      <div aria-hidden className="wide-gutter">
        <div className="h-[5px] overflow-hidden rounded-full bg-line">
          <div className="h-full origin-left rounded-full bg-red" style={{ transform: `scaleX(${place.shown})` }} />
        </div>
      </div>
    </section>
  );
}
