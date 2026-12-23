"use client";

import { cn } from "@/lib/cn";
import type { Slot } from "@/lib/photos";
import { useLang, useSite, useViewer } from "../providers";
import { type Entrance, Enter, tilt } from "../ui/motion";
import { Heart } from "./heart";

type Props = { slot: Slot; sizes: string; shape: string; order?: number; className?: string; kind?: Entrance };

/** A photo with its name and a heart. Clicking it opens the viewer. */
export function PhotoCard({ slot, sizes, shape, order = 0, className, kind = "wipe" }: Props) {
  const { t } = useLang();
  const { photo, photoAlt } = useSite();
  const { show } = useViewer();
  return (
    <figure className={className}>
      <Enter
        as="button"
        kind={kind}
        order={order}
        type="button"
        aria-label={t("Enlarge: {title}", { title: t(slot.title) })}
        onClick={() => show(slot.key)}
        className={cn("group relative block w-full cursor-zoom-in overflow-hidden rounded-[28px] bg-line transition-transform duration-250 ease-out", shape)}
        {...tilt}
      >
        <img
          {...photo(slot.key, sizes)}
          alt={photoAlt(slot.key)}
          loading="lazy"
          decoding="async"
          draggable={false}
          style={{ objectPosition: slot.at }}
          className="absolute inset-0 size-full object-cover transition-[scale] duration-700 ease-out-soft group-hover:scale-[1.06]"
        />
      </Enter>
      <figcaption className="flex items-start justify-between gap-2.5 pt-2.5 text-[15px] text-soft">
        <span>
          <b className="block text-[17px] text-ink">{t(slot.title)}</b>
          {slot.note && t(slot.note)}
        </span>
        <Heart photo={slot.key} />
      </figcaption>
    </figure>
  );
}
