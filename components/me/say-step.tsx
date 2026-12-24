"use client";

import { Button, Problem } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";
import { ownStepNames, type Step } from "@/lib/platform/shoots/steps";

/** The big buttons for the day itself, made for one thumb. The next one to say stands out. */
export function SaySteps({ path, job, day, about, left }: { path: string; job: string; day: string; about: string; left: Step[] }) {
  const { send, busy, problem } = useSend();
  return (
    <div className="mt-4 grid gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {left.map((step, i) => <Button key={step} look={i === 0 ? "red" : "quiet"} disabled={busy} aria-label={`${ownStepNames[step]}: ${about}`} className="min-h-14 justify-center text-lg" onClick={() => void send("POST", path, { job, day, step })}>{ownStepNames[step]}</Button>)}
      </div>
      <Problem>{problem}</Problem>
    </div>
  );
}
