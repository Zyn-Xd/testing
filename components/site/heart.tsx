"use client";

import { cn } from "@/lib/cn";
import { slotByKey } from "@/lib/photos";
import { useLang, usePicks } from "../providers";
import { Icon } from "../ui/icon";
import { animate } from "../ui/motion";

export function Heart({ photo, className }: { photo: string; className?: string }) {
  const { t } = useLang();
  const { picks, toggle } = usePicks();
  const on = picks.includes(photo);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={t("Pick this photo: {title}", { title: t(slotByKey(photo)?.title ?? "") })}
      onClick={(event) => {
        toggle(photo);
        animate(event.currentTarget, [{ scale: 0.6 }, { scale: 1.3 }, { scale: 1 }], { duration: 420 });
      }}
      className={cn("grid size-[46px] flex-none place-items-center rounded-full border-2 text-[17px] transition hover:scale-110", on ? "border-red bg-red text-plum" : "border-line hover:border-current", className)}
    >
      <Icon name="heart" />
    </button>
  );
}
