"use client";

import { Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

export function DeleteBooking({ handle, id, title }: { handle: string; id: string; title: string }) {
  const { send, busy, problem } = useSend();
  const remove = async () => {
    if (!window.confirm(`Delete “${title}”? Its schedule, contacts, lists and history go too. You can’t get it back.`)) return;
    if (await send("DELETE", `${handle}/bookings/${id}`, undefined, false)) location.assign(`/studio/${handle}/bookings`);
  };
  return <div><TextButton disabled={busy} className="text-error" onClick={remove}>Delete booking</TextButton><Problem>{problem}</Problem></div>;
}
