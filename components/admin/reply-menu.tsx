"use client";

import { useState } from "react";
import { replyLink, replyNames } from "@/lib/admin/replies";
import { dayName } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { ButtonLink } from "../ui/button";
import { Select } from "./parts";
import { useAdmin } from "./tools";

/** Picks a starting text. The mail app opens with it, so it can be changed before sending. */
export function ReplyMenu({ booking: { id, data: request } }: { booking: Booking }) {
  const { data } = useAdmin();
  const [name, setName] = useState(replyNames[0]);
  const day = request.date && dayName(request.date, request.lang);
  return (
    <>
      <Select label="Reply with" options={replyNames} value={name} onChange={(e) => setName(e.target.value)} />
      <ButtonLink look="red" icon="mail" href={replyLink(name, { request, record: data.records[id], day, me: data.content.name })}>Write the email</ButtonLink>
    </>
  );
}
