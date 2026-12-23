"use client";

import { cn } from "@/lib/cn";
import { summary } from "@/lib/booking";
import { useLang, usePicks } from "../providers";
import { useBooking } from "./booking-state";

// These change with every key or slider step, so they don't slide in each time.
const steady = ["Place", "Budget", "From", "Pictures"];

export function BookingSummary() {
  const { lang, t } = useLang();
  const { picks } = usePicks();
  const { draft } = useBooking();
  return (
    <aside aria-label={t("Booking summary")} className="flex flex-col rounded-[22px] bg-plum px-7 py-[30px] text-white max-lg:order-2">
      <h3 className="mb-3.5">{t("Your booking")}</h3>
      <dl>
        {summary(draft, picks, lang).map(({ name, value }) => (
          <div key={name} className="grid grid-cols-[92px_minmax(0,1fr)] gap-3 border-b border-white/17 py-3">
            <dt className="text-[#d9c3cf]">{t(name)}</dt>
            <dd key={steady.includes(name) ? name : value} className={cn("leading-[1.35] [overflow-wrap:anywhere]", value ? "font-semibold" : "text-[#b59aa9]", value && !steady.includes(name) && "animate-step [--from:-14px]")}>
              {value || t("Not set yet")}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-auto pt-6 text-[15px] text-[#d9c3cf]">{t("You can change any answer before you finish.")}</p>
    </aside>
  );
}
