"use client";

import { type FormEvent, useContext } from "react";
import type { SiteImage } from "@/lib/platform/site/types";
import { described } from "@/lib/platform/site/rules";
import { Badge, Button, Card, Empty, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { FrenchOn } from "./fields";
import { Thumb } from "./image-picker";
import { PhotoUpload } from "./photo-upload";

function PhotoRow({ handle, image }: { handle: string; image: SiteImage }) {
  const french = useContext(FrenchOn);
  const { send, busy, problem } = useSend();
  const path = `${handle}/site/images/${image.id}`;
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send("PUT", path, { alt_fr: image.alt_fr, ...Object.fromEntries(new FormData(event.currentTarget)) });
  };
  return (
    <li className="grid gap-4 rounded-[20px] border-2 border-line p-4 sm:grid-cols-[150px_1fr]">
      <Thumb handle={handle} image={image} className="h-auto max-h-48" />
      <form onSubmit={save} className="grid content-start gap-3">
        {!described(image.alt_en) ? <p><Badge tone="warn">Say what this photo shows</Badge></p> : french && !described(image.alt_fr) && <p><Badge tone="warn">No French description</Badge></p>}
        <Input label={french ? "Description (English)" : "Description"} name="alt_en" defaultValue={image.alt_en} maxLength={250} required />
        {french && <Input label="Description (French)" name="alt_fr" lang="fr" defaultValue={image.alt_fr} maxLength={250} />}
        <Problem>{problem}</Problem>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" look="quiet" small disabled={busy}>Save description</Button>
          <TextButton disabled={busy} onClick={() => { if (confirm("Delete this photo? It can’t be brought back.")) void send("DELETE", path); }}>Delete<span className="sr-only"> photo: {image.alt_en}</span></TextButton>
        </div>
      </form>
    </li>
  );
}

/** Photos that still need a description come first, because people who can’t see them get nothing without one. */
export function Photos({ handle, images: all, french }: { handle: string; images: SiteImage[]; french: boolean }) {
  const lacking = (image: SiteImage) => !described(image.alt_en) || (french && !described(image.alt_fr));
  const missing = all.filter(lacking);
  const images = [...missing, ...all.filter((image) => !lacking(image))];
  return (
    <FrenchOn value={french}>
      <div className="grid gap-5">
        <Card title="Upload a photo"><PhotoUpload handle={handle} /></Card>
        {missing.length > 0 && <p role="status" className="font-semibold">{missing.length === 1 ? "One photo needs a description. It is first below." : `${missing.length} photos need a description. They are first below.`}</p>}
        {images.length ? <ul className="grid gap-3">{images.map((image) => <PhotoRow key={image.id} handle={handle} image={image} />)}</ul> : <Empty><p>No photos yet. Upload the first one above, then choose it in a page.</p></Empty>}
      </div>
    </FrenchOn>
  );
}
