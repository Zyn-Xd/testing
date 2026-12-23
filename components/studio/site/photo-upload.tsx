"use client";

import { type FormEvent, useContext, useRef, useState } from "react";
import type { SiteImage } from "@/lib/platform/site/types";
import { shrink } from "../../admin/shrink";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { FrenchOn } from "./fields";

async function resized(file: File) {
  const big = await shrink(file, 1600, 0.82);
  return { big: big.size > 1_200_000 ? await shrink(file, 1400, 0.6) : big, small: await shrink(file, 640, 0.76) };
}

/** Makes the photo smaller here, then uploads it with its description. */
export function PhotoUpload({ handle, onDone }: { handle: string; onDone?: (image: SiteImage) => void }) {
  const french = useContext(FrenchOn);
  const { send, busy, problem, setProblem } = useSend();
  const [working, setWorking] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation(); // The picker sits inside the page editor.
    const typed = new FormData(event.currentTarget);
    const file = typed.get("file");
    if (!(file instanceof File) || !file.size) return setProblem("Choose a photo first.");
    setWorking(true);
    try {
      const { big, small } = await resized(file);
      const body = new FormData();
      body.set("big", big);
      body.set("small", small);
      body.set("alt_en", String(typed.get("alt_en")));
      body.set("alt_fr", String(typed.get("alt_fr") ?? ""));
      const answer = await send<{ image: SiteImage }>("POST", `${handle}/site/images`, body);
      if (answer) {
        form.current?.reset();
        onDone?.(answer.image);
      }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "That photo couldn’t be read.");
    } finally {
      setWorking(false);
    }
  };
  return (
    <form ref={form} onSubmit={submit} className="grid gap-4">
      <Input label="Photo" name="file" type="file" accept="image/*" required />
      <div className={french ? "grid gap-4 sm:grid-cols-2" : ""}>
        <Input label={french ? "Describe it (English)" : "Describe it"} name="alt_en" maxLength={250} required />
        {french && <Input label="Describe it (French)" name="alt_fr" lang="fr" maxLength={250} />}
      </div>
      <p className="text-soft">Say what the photo shows, for people who can’t see it. For example: “A woman in a long red coat, walking”.</p>
      <Problem>{problem}</Problem>
      <Button type="submit" look="red" disabled={busy || working} className="justify-self-start">{busy || working ? "Uploading…" : "Upload photo"}</Button>
    </form>
  );
}
