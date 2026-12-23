"use client";

import { useState } from "react";
import { mailLink } from "@/lib/platform/messages/words";
import { Area, Button, ButtonLink, Card, Input } from "../ui";

/** A message about a late invoice, to change and send from the reader's own mail app. */
export function Reminder({ email, subject: first, body: start }: { email: string; subject: string; body: string }) {
  const [subject, setSubject] = useState(first);
  const [body, setBody] = useState(start);
  const [said, setSaid] = useState("");
  const copy = () => navigator.clipboard.writeText(`${subject}\n\n${body}`).then(() => setSaid("Copied."), () => setSaid("Copying didn’t work. Select the words and copy them yourself."));
  return (
    <Card title="Remind them">
      <details>
        <summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Write a reminder</summary>
        <div className="mt-2 grid gap-4">
          <Input label="Subject" maxLength={200} value={subject} onChange={(event) => setSubject(event.target.value)} />
          <Area label="Message" rows={12} maxLength={3000} value={body} onChange={(event) => setBody(event.target.value)} />
          {!email && <p className="text-soft">This client has no email address yet, so copy the message instead.</p>}
          <div className="flex flex-wrap items-center gap-2.5">
            {email && <ButtonLink look="red" href={mailLink(email, subject, body)}>Open in your mail app</ButtonLink>}
            <Button look="quiet" icon="copy" onClick={copy}>Copy</Button>
            <span role="status">{said}</span>
          </div>
        </div>
      </details>
    </Card>
  );
}
