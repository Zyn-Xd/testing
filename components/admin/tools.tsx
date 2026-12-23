"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AdminData } from "@/lib/types";
import { Button } from "../ui/button";
import { ApiError } from "./api";

type Tools = {
  data: AdminData;
  update: (change: (data: AdminData) => AdminData) => void;
  /** Shows a short message at the bottom of the screen. */
  say: (text: string) => void;
  /** Asks before something is deleted. */
  confirm: (question: string) => Promise<boolean>;
  /** Runs a change and shows what went wrong if it fails. */
  attempt: (work: () => Promise<void>) => Promise<void>;
  unsaved: boolean;
  setUnsaved: (unsaved: boolean) => void;
};
const Context = createContext<Tools | null>(null);
export function useAdmin() {
  const tools = useContext(Context);
  if (!tools) throw new Error("This component needs <AdminTools> around it.");
  return tools;
}

export function AdminTools({ start, onSignedOut, children }: { start: AdminData; onSignedOut: () => void; children: ReactNode }) {
  const [data, update] = useState(start);
  const [message, setMessage] = useState("");
  const [question, setQuestion] = useState("");
  const [unsaved, setUnsaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const answer = useRef<(yes: boolean) => void>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);

  const say = useCallback((text: string) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(""), 4500);
  }, []);
  const confirm = useCallback((text: string) => {
    setQuestion(text);
    dialog.current?.showModal();
    return new Promise<boolean>((resolve) => (answer.current = resolve));
  }, []);
  const attempt = useCallback(
    async (work: () => Promise<void>) => {
      try {
        await work();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return onSignedOut();
        say(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      }
    },
    [say, onSignedOut],
  );

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const tools = useMemo(() => ({ data, update, say, confirm, attempt, unsaved, setUnsaved }), [data, say, confirm, attempt, unsaved]);
  return (
    <Context value={tools}>
      {children}
      <div role="status" className="fixed bottom-[92px] left-1/2 z-10 max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-3xl bg-ink px-6 py-3 font-semibold text-page empty:hidden">{message}</div>
      <dialog
        ref={dialog}
        onClose={(event) => {
          answer.current?.(event.currentTarget.returnValue === "yes");
          event.currentTarget.returnValue = "";
        }}
        className="m-auto max-w-[440px] rounded-[28px] bg-page p-7 text-ink backdrop:bg-[#170d14b3]"
      >
        <p>{question}</p>
        <form method="dialog" className="mt-5 flex flex-wrap gap-2.5">
          <Button type="submit" look="quiet" value="no">Keep it</Button>
          <Button type="submit" look="red" value="yes">Delete</Button>
        </form>
      </dialog>
    </Context>
  );
}
