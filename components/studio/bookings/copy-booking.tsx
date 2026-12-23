"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useRef } from "react";
import { Button, Input, Problem } from "../ui";
import { useSend } from "../use-send";

/** Starts a new enquiry from this booking, for a client who books the same job again. */
export function CopyBooking({ handle, id, schedule }: { handle: string; id: string; schedule: boolean }) {
  const { send, busy, problem } = useSend();
  const router = useRouter();
  const box = useRef<HTMLDialogElement>(null);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const made = await send<{ id: string }>("POST", `${handle}/bookings/${id}/copy`, Object.fromEntries(new FormData(event.currentTarget)), false);
    if (!made) return;
    box.current?.close();
    router.push(`/studio/${handle}/bookings/${made.id}`);
  };
  return (
    <>
      <Button look="quiet" onClick={() => box.current?.showModal()}>Copy</Button>
      <dialog ref={box} aria-labelledby="copy-title" className="m-auto w-[min(440px,calc(100vw-24px))] rounded-[14px] bg-page p-6 text-ink backdrop:bg-[#0009]">
        <form onSubmit={submit} className="grid gap-4">
          <h2 id="copy-title" className="text-2xl">Copy this booking</h2>
          <p>The copy is a new enquiry with the same client, models, contacts and lists.{schedule && " The schedule moves to the new dates."}</p>
          <Input label="First day (optional)" name="starts_on" type="date" autoFocus />
          <Problem>{problem}</Problem>
          <div className="flex gap-2.5"><Button type="submit" look="red" disabled={busy}>Make the copy</Button><Button look="quiet" onClick={() => box.current?.close()}>Cancel</Button></div>
        </form>
      </dialog>
    </>
  );
}
