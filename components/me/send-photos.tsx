"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { shrink } from "@/components/admin/shrink";
import { Button, Input, Problem } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";

/** Offers new photos to the agency. They're made smaller here first, so a phone's big files go quickly. */
export function SendPhotos({ path, room }: { path: string; room: number }) {
  const router = useRouter();
  const { send, busy, problem, setProblem } = useSend();
  const [round, setRound] = useState(0);
  const [said, setSaid] = useState("");
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const given = new FormData(event.currentTarget);
    const files = given.getAll("photos").filter((file): file is File => file instanceof File && file.size > 0);
    if (!files.length) return setProblem("Choose a photo first.");
    if (files.length > room) return setProblem(room === 1 ? "There’s room for one more photo until your agency answers." : `There’s room for ${room} more photos until your agency answers.`);
    let done = 0;
    let failed = "";
    for (const file of files) {
      setSaid(`Sending photo ${done + 1} of ${files.length}.`);
      try {
        const form = new FormData();
        form.set("note", String(given.get("note") ?? ""));
        form.set("big", await shrink(file, 1400, 0.72));
        form.set("small", await shrink(file, 480, 0.7));
        if (done + 1 === files.length) form.set("last", "yes");
        if (!(await send("POST", path, form, false))) break;
        done++;
      } catch (error) {
        failed = `${file.name}: ${error instanceof Error ? error.message : "That photo couldn’t be read."}`;
        break;
      }
    }
    setSaid(done === files.length ? "Sent. Your agency has been told." : done ? `${done} of ${files.length} sent.` : "");
    if (failed) setProblem(failed);
    if (done) router.refresh();
    if (done === files.length) setRound(round + 1);
  };
  return (
    <form key={round} onSubmit={add} className="grid gap-4 sm:grid-cols-2">
      <Input label="Photos" name="photos" type="file" accept="image/*" multiple required />
      <Input label="A note (optional)" name="note" maxLength={200} placeholder="Such as: new hair, taken today" />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2"><Button type="submit" disabled={busy}>Send photos</Button><span role="status">{said}</span></div>
      <Problem>{problem}</Problem>
    </form>
  );
}
