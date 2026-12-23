"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { sizeText, type Unit } from "@/lib/format";
import type { FactName, SizeName } from "@/lib/types";
import { useLang, useSite } from "../providers";
import { Enter } from "../ui/motion";
import { Heading, Section, twoColumns } from "./section";

const order: (SizeName | FactName)[] = ["Age", "Height", "Chest", "Waist", "Hips", "Inseam", "Clothing size", "Shoe size", "Eyes", "Hair", "Tattoos", "Piercings"];
const units: [Unit, string][] = [["cm", "cm"], ["in", "inches"]];

export function Measurements() {
  const { lang, t } = useLang();
  const { stats, unit, setUnit } = useSite();
  return (
    <Section id="stats" className={twoColumns}>
      <div>
        <Heading>{t("Measurements")}</Heading>
        <p className="mt-5 text-soft">{t("For castings and fittings. If you need a size that isn’t here, ask me.")}</p>
        <div role="group" aria-label={t("Units")} className="mt-[26px] inline-flex rounded-full border-2 border-line p-[5px]">
          {units.map(([key, text]) => (
            <button key={key} type="button" aria-pressed={unit === key} onClick={() => setUnit(key)} className="min-h-11 rounded-full px-5 text-base font-semibold transition-colors aria-pressed:bg-ink aria-pressed:text-page">
              {t(text)}
            </button>
          ))}
        </div>
      </div>
      <dl className="grid gap-x-9 sm:grid-cols-2">
        {order.map((name, i) => (
          <Enter key={name} order={i} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-line py-4">
            <dt className="font-semibold">{t(name)}</dt>
            <dd key={unit} className="animate-rise font-display text-[26px] leading-none font-bold">{sizeText(stats[name], unit, lang, name)}</dd>
          </Enter>
        ))}
      </dl>
    </Section>
  );
}

// How much room a garment needs over the body, in cm: under `tight` it won't close, over `loose` it needs pins.
const parts = [
  { name: "Chest", tight: 4, loose: 14 },
  { name: "Waist", tight: 2, loose: 10 },
  { name: "Hips", tight: 3, loose: 12 },
] as const;

export function FitCheck() {
  const { lang, t } = useLang();
  const { stats, unit } = useSite();
  const [sizes, setSizes] = useState(() => Object.fromEntries(parts.map((p) => [p.name, Math.round(stats[p.name]) + p.tight + 2])));
  const checked = parts.map((part) => {
    const room = sizes[part.name] - stats[part.name];
    const result = room < 0 ? "Smaller than I am" : room < part.tight ? "Very tight" : room > part.loose ? "Loose, but it can be pinned" : "Good";
    return { ...part, result, tooTight: room < part.tight, tooLoose: room > part.loose };
  });
  const names = (list: typeof checked) => list.map((p) => t(p.name).toLowerCase()).join(t(" and "));
  const tight = checked.filter((p) => p.tooTight);
  const loose = checked.filter((p) => p.tooLoose);
  const verdict = tight.length ? t("Too tight at the {parts}", { parts: names(tight) }) : loose.length ? t("It fits, loose at the {parts}", { parts: names(loose) }) : t("It should fit well");

  return (
    <Section id="fit" className={cn(twoColumns, "items-center")}>
      <div>
        <Heading>{t("Fit check")}</Heading>
        <p className="mt-5 text-soft">{t("See if your samples will fit me. Measure the clothes laid flat, double the width, and set the sliders. It’s a guide, so please still plan a fitting.")}</p>
      </div>
      <Enter className="grid gap-5 rounded-[32px] border-2 border-line p-[clamp(18px,3vw,36px)]">
        {checked.map(({ name, result }) => {
          const min = Math.round(stats[name]) - 16;
          const max = min + 40;
          return (
            <div key={name}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3.5 font-semibold">
                <label htmlFor={`fit-${name}`}>{t("{part} of the garment", { part: lang === "fr" ? t(name).toLowerCase() : name })}</label>
                <output htmlFor={`fit-${name}`} className="font-display text-[28px] leading-none font-extrabold">{sizeText(sizes[name], unit, lang)}</output>
              </div>
              <input id={`fit-${name}`} type="range" min={min} max={max} value={sizes[name]} onChange={(e) => setSizes({ ...sizes, [name]: Number(e.target.value) })} className="slider [--thumb:var(--color-red)] [--track:var(--line)]" style={{ "--v": `${((sizes[name] - min) / (max - min)) * 100}%` } as React.CSSProperties} />
              <p className="text-base text-soft">{t(result)}</p>
            </div>
          );
        })}
        <p role="status" className={cn("rounded-[22px] px-6 py-5 font-display text-[clamp(30px,3.4vw,42px)] leading-none font-extrabold text-plum transition-colors", tight.length ? "bg-red" : "bg-sky")}>{verdict}</p>
      </Enter>
    </Section>
  );
}
