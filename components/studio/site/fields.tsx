"use client";

import { createContext, useContext } from "react";
import type { SiteButton } from "@/lib/platform/site/types";
import type { Both } from "@/lib/types";
import { Area, Input } from "../ui";

/** Whether the site has French, so French boxes only show when they're used. */
export const FrenchOn = createContext(false);

export function BothField({ label, value, onChange, max, area, required }: { label: string; value: Both; onChange: (value: Both) => void; max: number; area?: boolean; required?: boolean }) {
  const french = useContext(FrenchOn);
  const Box = (area ? Area : Input) as typeof Input;
  const field = (lang: "en" | "fr", name: string) => <Box label={name} lang={lang} value={value[lang]} maxLength={max} required={required && lang === "en"} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} {...(area && { rows: 5 })} />;
  return french ? <div className="grid gap-3 sm:grid-cols-2">{field("en", `${label} (English)`)}{field("fr", `${label} (French)`)}</div> : field("en", label);
}

export function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  return (
    <label className="block font-semibold">{label}
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="mt-1.5 block min-h-12 w-full rounded-[14px] border-2 border-line bg-page px-3.5 py-2 font-normal focus:border-ink focus:outline-none">
        {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
  );
}

export const Tick = ({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) => (
  <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-5 flex-none accent-red" />{label}</label>
);

export type PageChoice = { id: string; name: string };
export function ButtonFields({ value, onChange, pages }: { value: SiteButton; onChange: (value: SiteButton) => void; pages: PageChoice[] }) {
  const kind = value.to.startsWith("page:") || !value.to ? value.to : value.to.startsWith("mailto:") ? "mailto:" : "https://";
  const known = !kind.startsWith("page:") || pages.some((p) => `page:${p.id}` === kind);
  const options = [["", "Nowhere (no button)"], ...pages.map((p) => [`page:${p.id}`, `Page: ${p.name}`]), ["https://", "Another website"], ["mailto:", "An email address"], ...(known ? [] : [[kind, "A page that was deleted"]])] as [string, string][];
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 font-semibold">Button</legend>
      <BothField label="Words on the button" value={value.label} max={60} onChange={(label) => onChange({ ...value, label })} />
      <Pick label="Goes to" value={kind} options={options} onChange={(to) => onChange({ ...value, to })} />
      {kind === "https://" && <Input label="Web address" type="url" placeholder="https://" value={value.to} maxLength={500} onChange={(e) => onChange({ ...value, to: e.target.value.startsWith("https://") ? e.target.value : `https://${e.target.value.replace(/^(https?:?\/{0,2})/, "")}` })} />}
      {kind === "mailto:" && <Input label="Email address" type="email" value={value.to.slice(7)} maxLength={200} onChange={(e) => onChange({ ...value, to: `mailto:${e.target.value}` })} />}
    </fieldset>
  );
}
