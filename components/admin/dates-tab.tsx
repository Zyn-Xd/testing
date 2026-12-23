"use client";

import { useState } from "react";
import { addMonths, dayName, monthDays, monthName, monthOf, monthsBetween, todayInLondon } from "@/lib/format";
import { call } from "./api";
import { Panel, TextButton } from "./parts";
import { useAdmin } from "./tools";

const weekNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function DatesTab() {
  const { data, update, say, attempt } = useAdmin();
  const today = todayInLondon();
  const now = monthOf(today);
  const [month, setMonth] = useState(now);
  const ahead = monthsBetween(now, month);
  const { lead, days } = monthDays(month);

  const flip = (day: string) =>
    attempt(async () => {
      const take = !data.days.includes(day);
      await call(take ? "PUT" : "DELETE", `days/${day}`);
      update((current) => ({ ...current, days: take ? [...current.days, day] : current.days.filter((d) => d !== day) }));
      say(`${dayName(day)} is ${take ? "taken" : "free"}.`);
    });

  return (
    <Panel title="Dates" note="Click a day to mark it as taken, or to free it again. Clients can’t choose a taken day.">
      <div className="max-w-[620px] rounded-[28px] bg-card p-3.5 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <TextButton disabled={ahead <= 0} onClick={() => setMonth(addMonths(month, -1))}>Earlier</TextButton>
          <h3 aria-live="polite">{monthName(month)}</h3>
          <TextButton disabled={ahead >= 11} onClick={() => setMonth(addMonths(month, 1))}>Later</TextButton>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center">
          {weekNames.map((name) => <b key={name} className="text-sm text-soft">{name}</b>)}
          {Array.from({ length: lead }, (_, i) => <span key={i} />)}
          {days.map((day) => {
            const taken = data.days.includes(day);
            return (
              <button key={day} type="button" disabled={day < today} aria-pressed={taken} aria-label={`${dayName(day)}, ${taken ? "taken" : "free"}`} onClick={() => flip(day)} className="min-h-12 rounded-[14px] bg-page p-0.5 font-semibold enabled:hover:inset-ring-2 enabled:hover:inset-ring-ink disabled:opacity-35 aria-pressed:bg-red aria-pressed:text-plum sm:min-h-[58px]">
                {Number(day.slice(8))}
                <small className="block h-4 text-xs max-sm:hidden">{taken && "Taken"}</small>
              </button>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}
