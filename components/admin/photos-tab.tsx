"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { photoUrl, photoWidths, type Slot, slots } from "@/lib/photos";
import { call } from "./api";
import { Panel, TextButton } from "./parts";
import { shrink } from "./shrink";
import { useAdmin } from "./tools";

export function PhotosTab() {
  return (
    <Panel title="Photos" note="Choose a new picture for any spot. Large photos are made smaller for you before they’re saved.">
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">{slots.map((slot) => <PhotoSpot key={slot.key} slot={slot} />)}</div>
    </Panel>
  );
}

function PhotoSpot({ slot: { key, label } }: { slot: Slot }) {
  const { data, update, say, confirm, attempt } = useAdmin();
  const [busy, setBusy] = useState(false);

  const replace = (file: File) =>
    attempt(async () => {
      setBusy(true);
      say("Saving the photo.");
      try {
        const width = photoWidths(key);
        const form = new FormData();
        form.append("big", await shrink(file, width.big, 0.72));
        form.append("small", await shrink(file, width.small, 0.7));
        const { version } = await call<{ version: number }>("PUT", `photo/${key}`, form);
        update((now) => ({ ...now, photos: { ...now.photos, [key]: version } }));
        say("Photo changed.");
      } finally {
        setBusy(false);
      }
    });
  const restore = () =>
    attempt(async () => {
      if (!(await confirm(`Delete your photo from “${label}”? The sample photo comes back.`))) return;
      await call("DELETE", `photo/${key}`);
      update((now) => {
        const { [key]: _, ...photos } = now.photos;
        return { ...now, photos };
      });
      say("The sample photo is back.");
    });

  return (
    <figure className={cn("grid content-start gap-2", busy && "opacity-50")}>
      <img src={photoUrl(key, data.photos, "small")} alt="" loading="lazy" className="aspect-4/5 w-full rounded-[20px] bg-line object-cover object-[50%_20%]" />
      <figcaption className="font-semibold">{label}</figcaption>
      <span className="relative grid min-h-[46px] place-items-center rounded-full border-2 border-line font-semibold hover:border-ink has-focus-visible:outline-3 has-focus-visible:outline-offset-2">
        Change
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          aria-label={`Change photo: ${label}`}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void replace(file);
          }}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </span>
      {data.photos[key] != null && <TextButton onClick={restore}>Go back to the sample</TextButton>}
    </figure>
  );
}
