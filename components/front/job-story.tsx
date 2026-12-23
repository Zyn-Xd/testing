"use client";

import { type ReactNode, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { moneyText } from "@/lib/platform/money";
import { Badge, Button, Input } from "../studio/ui";
import { faces } from "./faces";

const people = Object.keys(faces).slice(0, 4);
const BUSY = "Sample Ben";
const FEE = 45_000;
const answers = ["Yes", "Maybe", "No"] as const;
type Answer = (typeof answers)[number];
const Face = ({ person, className }: { person: string; className?: string }) => <img src={faces[person].src} alt="" loading="lazy" style={{ objectPosition: faces[person].at }} className={cn("story-face flex-none rounded-[10px] bg-line object-cover", className)} />;
const steps = ["A client asks", "You choose models", "The client answers", "You confirm", "They sign", "You get paid"];
const choice = "min-h-11 rounded-[10px] border border-line px-4 font-semibold hover:border-soft aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-page";

/** One made-up job from start to finish. What you choose in a step carries into the next. */
export function JobStory() {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState(["Sample Amara", "Sample Chloe"]);
  const [said, setSaid] = useState<Record<string, Answer>>({ "Sample Amara": "Yes", "Sample Chloe": "Maybe" });
  const [name, setName] = useState("");
  const [signed, setSigned] = useState(false);
  const [paid, setPaid] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);

  const yes = picked.filter((person) => said[person] === "Yes");
  const free = yes.filter((person) => person !== BUSY);
  const toggle = (person: string) => setPicked((now) => people.filter((p) => (p === person ? !now.includes(p) : now.includes(p))));
  const go = (next: number) => {
    setStep(next);
    requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
  };
  // The later steps need someone to book. Say what to go back and change.
  const stuck = step === 1 && !picked.length ? "Choose at least one model." : step === 2 && !yes.length ? "Say yes to at least one model." : step === 3 && !free.length ? `${BUSY} is busy that day. Go back and say yes to someone else.` : "";

  const screens: { who: string; text: string; body: ReactNode }[] = [
    {
      who: "In your studio", text: "Example Knitwear needs models for a day. You add the job, and it starts as an enquiry.",
      body: <dl className="grid gap-4 sm:grid-cols-2">{[["Job", "Winter coats"], ["Client", "Example Knitwear"], ["Date", "14 January"], ["Place", "Studio, London"]].map(([label, value]) => <div key={label}><dt className="text-soft">{label}</dt><dd className="text-lg font-semibold">{value}</dd></div>)}<div><Badge>Enquiry</Badge></div></dl>,
    },
    {
      who: "In your studio", text: "Pick who might suit the job. You then get a private link to send to the client.",
      body: <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{people.map((person) => <li key={person}><label className="story-pick block cursor-pointer overflow-hidden rounded-[12px] font-semibold ring-1 ring-line has-checked:ring-3 has-checked:ring-red has-focus-visible:outline-3 has-focus-visible:outline-offset-4"><span className="block overflow-hidden"><Face person={person} className={cn("aspect-4/5 w-full rounded-none", !picked.includes(person) && "opacity-55 grayscale")} /></span><span className="flex min-h-12 items-center gap-2.5 px-3"><input type="checkbox" checked={picked.includes(person)} onChange={() => toggle(person)} className="size-5 flex-none accent-red" />{person}</span></label></li>)}</ul>,
    },
    {
      who: "What the client sees", text: "They open your link and answer for each model. They don’t need an account.",
      body: <ul>{picked.map((person) => <li key={person} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 first:border-0"><span className="flex items-center gap-4"><Face person={person} className={cn("h-20 w-16", said[person] === "No" && "opacity-45 grayscale")} /><b>{person}</b></span><span role="group" aria-label={person} className="flex gap-2">{answers.map((answer) => <button key={answer} type="button" aria-pressed={said[person] === answer} onClick={() => setSaid((now) => ({ ...now, [person]: answer }))} className={choice}>{answer}</button>)}</span></li>)}</ul>,
    },
    {
      who: "In your studio", text: "You see their answers and confirm the job. The studio checks nobody is booked twice.",
      body: <ul>{yes.map((person) => <li key={person} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 first:border-0"><span className="flex items-center gap-4"><Face person={person} className={cn("h-20 w-16", person === BUSY && "opacity-45 grayscale")} /><b>{person}</b></span>{person === BUSY ? <Badge tone="bad">Already booked on 14 January</Badge> : <Badge tone="good">Confirmed</Badge>}</li>)}</ul>,
    },
    {
      who: "What the client sees", text: "They read the contract at their own link, then type their name to sign.",
      body: signed ? <p className="text-lg"><Badge tone="good">Signed</Badge> <span className="ml-2">by {name.trim()}</span></p> : (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); if (name.trim()) setSigned(true); }}><Input label="Type any name" className="grow" maxLength={60} required value={name} onChange={(event) => setName(event.target.value)} /><Button type="submit">Sign</Button></form>
      ),
    },
    {
      who: "In your studio", text: "The invoice starts from the fees on the job. When the money arrives, you record it.",
      body: (
        <>
          <dl>{[...free.map((person) => [person, moneyText(FEE, "GBP")]), ["Total", moneyText(FEE * free.length, "GBP")]].map(([label, value], i) => <div key={label} className={cn("flex justify-between gap-4 border-t border-line py-3 first:border-0", i === free.length && "text-xl font-semibold")}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>)}</dl>
          <div className="mt-4 flex min-h-11 items-center" aria-live="polite">{paid ? <Badge tone="good">Paid</Badge> : <Button onClick={() => setPaid(true)}>Record the payment</Button>}</div>
        </>
      ),
    },
  ];
  const screen = screens[step];
  const last = step === steps.length - 1;
  const restart = () => { setSigned(false); setPaid(false); setName(""); go(0); };

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <ol className="hidden flex-col gap-1 lg:flex">
        {steps.map((text, i) => <li key={text} className="flex-none"><button type="button" disabled={i > step} aria-current={i === step ? "step" : undefined} onClick={() => go(i)} className="flex min-h-12 w-full items-center gap-3 rounded-[10px] px-4 text-left font-semibold text-soft enabled:hover:text-ink disabled:opacity-60 aria-[current]:bg-ink aria-[current]:text-page">{text}</button></li>)}
      </ol>
      <div className="flex min-h-[430px] flex-col rounded-[14px] border border-line bg-field p-6 sm:p-9">
        <p className="flex justify-between gap-4 text-soft"><span>{screen.who}</span><span className="lg:hidden">Step {step + 1} of {steps.length}</span></p>
        <h3 ref={title} tabIndex={-1} className="mt-1 text-4xl outline-none">{steps[step]}</h3>
        <p className="mt-3 mb-7 text-lg">{screen.text}</p>
        <div key={step} className="story-screen">{screen.body}</div>
        <div className="mt-auto flex flex-wrap items-center gap-3 pt-8">
          {step > 0 && <Button look="quiet" onClick={() => go(step - 1)}>Back</Button>}
          {last ? <Button look="quiet" onClick={restart}>Start again</Button> : <Button look="red" disabled={Boolean(stuck)} onClick={() => go(step + 1)}>Next: {steps[step + 1].toLowerCase()}</Button>}
          <p role="status" className="font-semibold text-error empty:hidden">{stuck}</p>
        </div>
      </div>
    </div>
  );
}
