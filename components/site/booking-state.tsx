"use client";

import { createContext, type ReactNode, useContext, useMemo, useState } from "react";
import { jobTypes } from "@/lib/photos";
import { scrollStyle } from "../ui/motion";

export type Draft = { job: string; uses: string[]; date: string; place: string; length: string; budget: number; name: string; company: string; email: string; message: string };
const empty: Draft = { job: "", uses: [], date: "", place: "", length: "", budget: 0, name: "", company: "", email: "", message: "" };

type Booking = {
  draft: Draft;
  change: (part: Partial<Draft>) => void;
  step: number;
  setStep: (step: number) => void;
  sent: boolean;
  setSent: (sent: boolean) => void;
  /** Fills in an answer from elsewhere on the page and takes the visitor to the form. */
  startWith: (part: Partial<Draft>) => void;
};
const Context = createContext<Booking | null>(null);
export function useBooking() {
  const booking = useContext(Context);
  if (!booking) throw new Error("This component needs <BookingState> around it.");
  return booking;
}

export function BookingState({ job, children }: { job?: string; children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>({ ...empty, job: jobTypes.find((j) => j.type === job)?.type ?? "" });
  const [step, setStep] = useState(0);
  const [sent, setSent] = useState(false);
  const value = useMemo<Booking>(() => {
    const change = (part: Partial<Draft>) => setDraft((now) => ({ ...now, ...part }));
    return {
      draft, change, step, setStep, sent, setSent,
      startWith(part) {
        change(part);
        setSent(false);
        setStep(part.date && draft.job ? 1 : 0);
        document.getElementById("contact")?.scrollIntoView({ behavior: scrollStyle() });
      },
    };
  }, [draft, step, sent]);
  return <Context value={value}>{children}</Context>;
}
