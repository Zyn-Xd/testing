"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { addMonths, dayName, monthDays, monthName, monthOf, monthsBetween } from "@/lib/format";
import { useLang, useSite } from "../providers";
import { ArrowButton, Button } from "../ui/button";
import { Enter } from "../ui/motion";
import { useBooking } from "./booking-state";
import { Section, SectionHead } from "./section";

export const weekNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const steps = [
  ["You send a request", "Tell me the job, the day and the place."],
  ["I reply by email", "I’ll say if I’m free and ask about anything that’s missing."],
  ["We agree in writing", "Fee, hours, and where the pictures can be used."],
  ["We shoot", "I arrive on time with my kit bag and comp card."],
];

export function Dates() {
  const { t } = useLang();
  return (
    <Section id="dates">
      <SectionHead title={t("Check my dates")} note={t("Choose a free day and it goes straight into your booking.")} />
      <div className="grid items-start gap-x-[6vw] gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Calendar />
        <ol className="grid gap-[30px]">
          {steps.map(([title, text], i) => (
            <Enter as="li" key={title} order={i} className="relative pl-[66px] not-last:after:absolute not-last:after:top-[50px] not-last:after:-bottom-6 not-last:after:left-[22px] not-last:after:w-0.5 not-last:after:bg-line">
              <span aria-hidden className="absolute -top-1 left-0 grid size-[46px] place-items-center rounded-full bg-sky font-display text-[27px] leading-none font-extrabold text-plum">{i + 1}</span>
              <h3>{t(title)}</h3>
              <p className="mt-1.5 text-soft">{t(text)}</p>
            </Enter>
          ))}
        </ol>
      </div>
    </Section>
  );
}

function Calendar() {
  const { lang, t } = useLang();
  const { today, days: taken } = useSite();
  const { startWith } = useBooking();
  const now = monthOf(today);
  // Late in the month, open on the next one: that's where the free days are.
  const [month, setMonth] = useState(() => (Number(today.slice(8)) > 20 ? addMonths(now, 1) : now));
  const [chosen, setChosen] = useState("");
  const { lead, days } = monthDays(month);
  const ahead = monthsBetween(now, month);

  return (
    <Enter className="rounded-[32px] border-2 border-line p-[clamp(14px,2.4vw,30px)]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 aria-live="polite" className="first-letter:uppercase">{monthName(month, lang)}</h3>
        <div className="flex gap-2.5">
          <ArrowButton to="left" className="size-[46px]" aria-label={t("Previous month")} disabled={ahead <= 0} onClick={() => setMonth(addMonths(month, -1))} />
          <ArrowButton to="right" className="size-[46px]" aria-label={t("Next month")} disabled={ahead >= 11} onClick={() => setMonth(addMonths(month, 1))} />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-[3px] text-center sm:gap-1.5">
        {weekNames.map((name) => <b key={name} className="pb-1 text-sm font-semibold text-soft">{t(name)}</b>)}
        {Array.from({ length: lead }, (_, i) => <span key={i} />)}
        {days.map((day) => {
          const past = day <= today;
          const full = !past && taken.includes(day);
          const name = dayName(day, lang);
          return (
            <button
              key={day}
              type="button"
              disabled={past || full}
              aria-pressed={chosen === day}
              aria-label={full ? t("{day}, taken", { day: name }) : name}
              onClick={() => setChosen(day)}
              className={cn("aspect-square min-h-10 w-full rounded-xl font-semibold transition duration-300 ease-spring sm:rounded-2xl", past || full ? "text-soft opacity-60" : "bg-[light-dark(#f3e9ee,#2c1b27)] hover:scale-108 hover:bg-red hover:text-plum aria-pressed:bg-red aria-pressed:text-plum", full && "line-through")}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <span role="status">{chosen ? dayName(chosen, lang) : t("Crossed-out days are taken.")}</span>
        <Button look="red" icon="calendar" disabled={!chosen} onClick={() => startWith({ date: chosen })}>{t("Book this day")}</Button>
      </div>
    </Enter>
  );
}
