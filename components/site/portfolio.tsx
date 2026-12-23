"use client";

import { digitals, portfolio } from "@/lib/photos";
import { useLang } from "../providers";
import { PhotoCard } from "./photo-card";
import { Section, SectionHead } from "./section";

// Two large photos on top, three smaller ones below.
const layout = [
  { place: "col-span-12 sm:col-span-7", shape: "aspect-7/8" },
  { place: "col-span-12 sm:col-span-5 sm:self-end", shape: "aspect-3/4" },
  { place: "col-span-6 sm:col-span-4", shape: "aspect-4/5" },
  { place: "col-span-6 sm:col-span-4", shape: "aspect-4/5" },
  { place: "col-span-12 sm:col-span-4", shape: "aspect-4/5" },
];

export function Portfolio() {
  const { t } = useLang();
  return (
    <Section id="work">
      <SectionHead title={t("Portfolio")} note={t("Tap the heart on any photo to add it to your booking request.")} />
      <div className="grid grid-cols-12 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-9">
        {portfolio.map((slot, i) => (
          <PhotoCard key={slot.key} slot={slot} order={i} className={layout[i].place} shape={layout[i].shape} sizes={i ? "(max-width:640px) 92vw, 34vw" : "(max-width:640px) 92vw, 52vw"} />
        ))}
      </div>
    </Section>
  );
}

export function Digitals() {
  const { t } = useLang();
  return (
    <Section id="digitals" tone="sky">
      <SectionHead title={t("Digitals")} note={t("Plain, unretouched photos in daylight, so you can see how I look today. Taken in November 2026.")} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {digitals.map((slot, i) => (
          <PhotoCard key={slot.key} slot={slot} order={i} shape="aspect-2/3" sizes="(max-width:640px) 44vw, 22vw" />
        ))}
      </div>
    </Section>
  );
}
