"use client";

import { type FormEvent, useContext } from "react";
import type { SiteImage } from "@/lib/platform/site/types";
import { Button, Card, Empty, Input, Problem, TextButton } from "../ui";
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

export const Photos = ({ handle, images, french }: { handle: string; images: SiteImage[]; french: boolean }) => (
  <FrenchOn value={french}>
    <div className="grid gap-5">
      <Card title="Upload a photo"><PhotoUpload handle={handle} /></Card>
      {images.length ? <ul className="grid gap-3">{images.map((image) => <PhotoRow key={image.id} handle={handle} image={image} />)}</ul> : <Empty><p>No photos yet. Upload the first one above, then choose it in a page.</p></Empty>}
    </div>
  </FrenchOn>
);
