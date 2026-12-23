"use client";

import { type CSSProperties, type FormEvent, type RefObject, useEffect, useRef, useState } from "react";
import { type Needed, problems, problemText, toRequest } from "@/lib/booking";
import { cn } from "@/lib/cn";
import { budgetText, MAX_BUDGET } from "@/lib/format";
import { jobTypes } from "@/lib/photos";
import { useLang, usePicks, useSite } from "../providers";
import { Button } from "../ui/button";
import { Choices } from "../ui/choices";
import { TextArea, TextField } from "../ui/field";
import { animate, scrollStyle } from "../ui/motion";
import { useBooking } from "./booking-state";

const stepNames = ["The job", "Date and place", "About you"];
const titles = ["What’s the job?", "When and where?", "Who’s asking?"];
const uses = ["Magazine", "Online shop", "Social media", "Paid ads", "Print", "Not decided"];
const lengths = ["Half day", "Full day", "Two days or more", "Not sure"];
const LAST = stepNames.length - 1;

export function BookingForm({ panel }: { panel: RefObject<HTMLDivElement | null> }) {
  const { lang, t } = useLang();
  const { today } = useSite();
  const { picks } = usePicks();
  const { draft, change, step, setStep, setSent } = useBooking();
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState("");
  const [direction, setDirection] = useState(1);
  const [moved, setMoved] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  // After a step change, start the reader at the new step's title.
  useEffect(() => {
    if (!moved) return;
    title.current?.focus({ preventScroll: true });
    const top = panel.current?.getBoundingClientRect().top ?? 0;
    if (top < 0) scrollBy({ top: top - 16, behavior: scrollStyle() });
  }, [moved, step, panel]);

  const goTo = (next: number) => {
    setDirection(next < step ? -1 : 1);
    setMoved(true);
    setStep(next);
  };
  const options = (list: string[]) => list.map((value) => ({ value, label: t(value) }));
  const wrong = checking ? problems(draft) : [];
  const error = (key: Needed) => (wrong.includes(key) ? t(problemText(key)) : undefined);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < LAST) return goTo(step + 1);
    if (sending) return;
    const missing = problems(draft);
    if (missing.length) {
      setChecking(true);
      form.current?.querySelector<HTMLElement>(`[name="${missing[0]}"]`)?.focus();
      animate(form.current, [{ translate: "0" }, { translate: "-9px" }, { translate: "8px" }, { translate: "-4px" }, { translate: "0" }], { duration: 380 });
      return;
    }
    const website = new FormData(event.currentTarget).get("website") ?? "";
    setFailure("");
    setSending(true);
    try {
      const response = await fetch("/api/book", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...toRequest(draft, picks, lang), website }),
      });
      if (response.ok) return setSent(true);
      const answer = (await response.json()) as { error: string };
      if (response.status === 409) goTo(1);
      setFailure(answer.error);
    } catch {
      setFailure("That didn’t send. Check your connection and try again. Your answers are still here.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form ref={form} noValidate onSubmit={submit} className="flex flex-col px-[clamp(16px,3.4vw,48px)] pt-[22px] pb-6 text-plum sm:pt-[30px]">
      <ol className="mb-[30px] grid grid-cols-3 gap-2.5">
        {stepNames.map((name, i) => (
          <li key={name}>
            <button type="button" aria-current={i === step ? "step" : undefined} onClick={() => goTo(i)} className="relative min-h-11 w-full pb-2.5 text-left text-base leading-tight font-semibold text-[#7a6472] aria-[current]:text-plum">
              {t(name)}
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-[5px] overflow-hidden rounded-full bg-rose">
                <span className={cn("block h-full origin-left rounded-full bg-red transition-transform duration-500 ease-out-soft", i > step && "scale-x-0")} />
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div key={step} className={cn("grid min-h-[400px] flex-1 content-start gap-[26px]", moved && "animate-step")} style={{ "--from": `${direction * 50}px` } as CSSProperties}>
        <h3 ref={title} tabIndex={-1} className="text-[clamp(32px,3.6vw,42px)] outline-none">{t(titles[step])}</h3>

        {step === 0 && (
          <>
            <Choices cards legend={t("Type of work")} name="job" options={jobTypes.map(({ type, icon }) => ({ value: type, label: t(type), icon }))} chosen={[draft.job]} onChoose={(job) => change({ job })} />
            <Choices many legend={t("Where will the pictures be used?")} name="uses" options={options(uses)} chosen={draft.uses} onChoose={(use) => change({ uses: uses.filter((u) => (u === use) !== draft.uses.includes(u)) })} />
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid gap-[18px] sm:grid-cols-2">
              <TextField label={t("Date")} name="date" type="date" min={today} value={draft.date} onChange={(e) => change({ date: e.target.value })} />
              <TextField label={t("City or studio")} name="place" autoComplete="off" maxLength={120} value={draft.place} onChange={(e) => change({ place: e.target.value })} />
            </div>
            <Choices legend={t("How long is the job?")} name="length" options={options(lengths)} chosen={[draft.length]} onChoose={(length) => change({ length })} />
            <div className="grid gap-2">
              <div className="flex items-baseline justify-between gap-3 font-semibold">
                <label htmlFor="budget">{t("Budget for the day")}</label>
                <output htmlFor="budget" className="font-display text-3xl leading-none font-extrabold">{budgetText(draft.budget, lang) || t("Not set")}</output>
              </div>
              <input id="budget" type="range" min={0} max={MAX_BUDGET} step={50} value={draft.budget} aria-valuetext={budgetText(draft.budget, lang) || t("Not set")} onChange={(e) => change({ budget: Number(e.target.value) })} className="slider" style={{ "--v": `${(draft.budget / MAX_BUDGET) * 100}%` } as CSSProperties} />
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid gap-[18px] sm:grid-cols-2">
              <TextField label={t("Your name")} name="name" autoComplete="name" maxLength={100} error={error("name")} value={draft.name} onChange={(e) => change({ name: e.target.value })} />
              <TextField label={t("Your email")} name="email" type="email" autoComplete="email" maxLength={200} error={error("email")} value={draft.email} onChange={(e) => change({ email: e.target.value })} />
            </div>
            <TextField label={t("Company or agency (optional)")} name="company" autoComplete="organization" maxLength={120} value={draft.company} onChange={(e) => change({ company: e.target.value })} />
            <TextArea label={t("Tell me about the job")} name="message" maxLength={4000} error={error("message")} value={draft.message} onChange={(e) => change({ message: e.target.value })} />
          </>
        )}
      </div>

      <div className="mt-[30px] flex justify-between gap-3">
        {step > 0 && <Button look="line" icon="left" onClick={() => goTo(step - 1)}>{t("Back")}</Button>}
        <Button type="submit" iconAfter="right" disabled={sending} className="ml-auto">{t(sending ? "Sending" : step < LAST ? "Next" : "Send request")}</Button>
      </div>
      <p role="alert" className="mt-1.5 text-[15px] font-semibold text-[#a51c09] empty:hidden">{failure && t(failure)}</p>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden hidden />
    </form>
  );
}
