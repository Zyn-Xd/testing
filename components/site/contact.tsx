"use client";

import { useRef } from "react";
import { slotByKey } from "@/lib/photos";
import { useLang, usePicks, useSite } from "../providers";
import { Icon } from "../ui/icon";
import { Enter } from "../ui/motion";
import { BookingForm } from "./booking-form";
import { BookingSent } from "./booking-sent";
import { BookingSummary } from "./booking-summary";
import { useBooking } from "./booking-state";
import { Section, SectionHead } from "./section";

export function Contact() {
  const { t } = useLang();
  const { sent } = useBooking();
  const panel = useRef<HTMLDivElement>(null);
  return (
    <Section id="contact" tone="red">
      <SectionHead title={t("Book me for a job")}>
        <p className="max-w-[40ch] text-[19px]">{t("Three short steps. Your booking summary fills in as you go, and nothing is confirmed until we both agree.")}</p>
      </SectionHead>
      <Picks />
      <Enter>
        <div ref={panel} className="grid scroll-mt-4 rounded-[26px] bg-white p-2 shadow-[0_30px_60px_-30px_#2b102299] [color-scheme:light] sm:rounded-[32px] sm:p-3.5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <BookingSummary />
          {sent ? <BookingSent panel={panel} /> : <BookingForm panel={panel} />}
        </div>
      </Enter>
    </Section>
  );
}

function Picks() {
  const { t } = useLang();
  const { thumb } = useSite();
  const { picks, toggle } = usePicks();
  if (!picks.length) return null;
  return (
    <div className="mb-9 grid gap-3.5 rounded-[28px] bg-white/22 px-[22px] py-5">
      <h3>{t("Pictures you picked")}</h3>
      <ul className="flex flex-wrap gap-3">
        {picks.map((key) => {
          const title = t(slotByKey(key)?.title ?? "");
          return (
            <li key={key} className="relative h-28 w-[88px]">
              <img src={thumb(key)} alt={title} className="size-full rounded-2xl object-cover object-[50%_20%]" />
              <button type="button" aria-label={t("Remove {title}", { title })} onClick={() => toggle(key)} className="absolute -top-2 -right-2 grid size-[34px] place-items-center rounded-full border-3 border-red bg-plum text-[10px] text-white after:absolute after:-inset-2">
                <Icon name="cross" />
              </button>
            </li>
          );
        })}
      </ul>
      <p>{t("These go into your request, so I know the look you want.")}</p>
    </div>
  );
}
