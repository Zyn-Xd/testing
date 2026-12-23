"use client";

import { type PointerEvent, useCallback, useEffect, useRef } from "react";
import { cn } from "@/lib/cn";
import { digitals, slots } from "@/lib/photos";
import { useLang, useSite, useViewer } from "../providers";
import { Button } from "../ui/button";
import { animate } from "../ui/motion";
import { Heart } from "./heart";

export function Viewer() {
  const { t } = useLang();
  const { photo, photoAlt, thumb } = useSite();
  const { shown, show } = useViewer();
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const press = useRef<{ x: number; y: number } | null>(null);
  const index = slots.findIndex((s) => s.key === shown);
  const slot = slots[index];

  useEffect(() => {
    const box = dialog.current;
    if (shown && !box?.open) {
      box?.showModal();
      animate(image.current, [{ scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 420 });
    }
    if (!shown && box?.open) box.close();
    strip.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [shown]);

  const move = useCallback(
    (by: number) => {
      show(slots[(index + by + slots.length) % slots.length].key);
      animate(image.current, [{ transform: `translateX(${by * 70}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420 });
    },
    [index, show],
  );

  const swipe = (event: PointerEvent) => {
    const from = press.current;
    press.current = null;
    if (!from) return;
    const across = event.clientX - from.x;
    if (Math.abs(across) > 50 && Math.abs(across) > Math.abs(event.clientY - from.y)) move(across < 0 ? 1 : -1);
  };

  const title = slot ? `${digitals.includes(slot) ? `${t("Digitals")}: ` : ""}${t(slot.title)}` : "";
  return (
    <dialog
      ref={dialog}
      aria-label={t("Photo viewer")}
      onClose={() => show(null)}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") move(-1);
        if (event.key === "ArrowRight") move(1);
      }}
      className="m-0 h-full max-h-none w-full max-w-none bg-plum text-white open:grid open:grid-rows-[minmax(0,1fr)_auto_auto]"
    >
      {slot && (
        <>
          <img
            ref={image}
            {...photo(slot.key, "100vw")}
            alt={photoAlt(slot.key)}
            draggable={false}
            onPointerDown={(event) => (press.current = { x: event.clientX, y: event.clientY })}
            onPointerUp={swipe}
            onPointerCancel={() => (press.current = null)}
            className="max-h-[calc(100%-16px)] max-w-[calc(100%-32px)] touch-pan-y place-self-end justify-self-center rounded-3xl"
          />
          <div ref={strip} className="gutter flex gap-2 overflow-x-auto pt-3.5 pb-1 [scrollbar-width:none]">
            {slots.map((s, i) => (
              <button
                key={s.key}
                type="button"
                aria-label={t(s.title)}
                aria-current={s === slot || undefined}
                onClick={() => show(s.key)}
                className={cn("h-[66px] w-[52px] flex-none overflow-hidden rounded-xl transition", s === slot ? "scale-108" : "opacity-45 hover:opacity-80", i === 0 && "ml-auto", i === slots.length - 1 && "mr-auto")}
              >
                <img src={thumb(s.key)} alt="" loading="lazy" className="size-full object-cover object-[50%_20%]" />
              </button>
            ))}
          </div>
          <div className="gutter flex flex-wrap items-center gap-2.5 py-3.5">
            <p aria-live="polite" className="mr-auto font-semibold max-sm:basis-full">{t("{title}, {n} of {total}", { title, n: index + 1, total: slots.length })}</p>
            <Heart photo={slot.key} className="border-white/50" />
            <Button small className="border-white" onClick={() => move(-1)}>{t("Previous")}</Button>
            <Button small className="border-white" onClick={() => move(1)}>{t("Next")}</Button>
            <Button small className="border-white" onClick={() => show(null)}>{t("Close")}</Button>
          </div>
        </>
      )}
    </dialog>
  );
}
