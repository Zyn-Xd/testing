"use client";

import { type ReactNode, useRef } from "react";
import { Button, TextButton } from "../ui";

/** A button that asks before it does something that can't be undone. */
export function AskButton({ question, yes, label, disabled, onYes, children }: { question: string; yes: string; label?: string; disabled?: boolean; onYes: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <TextButton aria-label={label} disabled={disabled} onClick={() => dialog.current?.showModal()}>{children}</TextButton>
      <dialog
        ref={dialog}
        aria-label={question}
        onClose={(event) => {
          const agreed = event.currentTarget.returnValue === "yes";
          event.currentTarget.returnValue = "";
          if (agreed) onYes();
        }}
        className="m-auto max-w-[440px] rounded-[28px] bg-page p-7 text-left font-normal text-ink backdrop:bg-[#170d14b3]"
      >
        <p>{question}</p>
        <form method="dialog" className="mt-5 flex flex-wrap gap-2.5">
          <Button type="submit" look="quiet" value="no">Cancel</Button>
          <Button type="submit" look="red" value="yes">{yes}</Button>
        </form>
      </dialog>
    </>
  );
}
