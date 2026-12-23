"use client";

import { useEffect, useId, useState } from "react";
import type { siteWords } from "@/lib/platform/site/words";
import type { Lang } from "@/lib/types";
import { box, Field } from "./contact-form";
import { useSiteForm } from "./use-site-form";

type Props = { action: string; lang: Lang; words: (typeof siteWords)[Lang]; privacy: string; off: boolean; sent: "yes" | "no" | null; role: string };

const isMinor = (born: string) => {
  const now = new Date();
  return born > `${now.getFullYear() - 18}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/** Works without JavaScript too. The guardian's boxes are always there then; with it, they only show for under-18s. The server decides either way. */
export function ApplyForm({ action, lang, words, privacy, off, sent, role }: Props) {
  const { done, busy, problem, answer, submit } = useSiteForm(action, words, lang, sent);
  const hint = useId();
  const [born, setBorn] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (done) return <div ref={answer} tabIndex={-1} role="status" className="rounded-(--corner) bg-card p-8 text-[22px] leading-snug font-semibold outline-none">{words.applied}</div>;
  const minor = born !== "" && isMinor(born);
  return (
    <form id="apply" method="post" action={action} onSubmit={submit} aria-describedby={hint} className="grid gap-5">
      <input type="hidden" name="lang" value={lang} />
      {role && <input type="hidden" name="role" value={role} />}
      <div aria-hidden className="absolute -left-[9999px]"><label>{words.leave}<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <Field label={words.name} name="name" autoComplete="name" maxLength={80} required />
      <Field label={words.email} name="email" type="email" autoComplete="email" maxLength={200} required />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={words.born} name="born_on" type="date" autoComplete="bday" required value={born} onChange={(event) => setBorn(event.target.value)} />
        <Field label={words.city} name="city" autoComplete="address-level2" maxLength={80} />
        <Field label={words.height} name="height" type="number" min={50} max={230} step={0.5} />
        <Field label={words.phone} name="phone" type="tel" autoComplete="tel" maxLength={40} />
      </div>
      {(!ready || minor) && (
        <fieldset className="grid gap-5 rounded-(--corner) bg-card p-6">
          <legend className="float-left font-semibold">{words.guardian}</legend>
          <p>{words.guardianHint}</p>
          <Field label={words.guardianName} name="guardian_name" maxLength={80} required={minor} />
          <Field label={words.guardianEmail} name="guardian_email" type="email" maxLength={200} required={minor} />
        </fieldset>
      )}
      <div><Field label={words.link} name="link" maxLength={300} autoCapitalize="none" /><p className="mt-2 text-soft">{words.linkHint}</p></div>
      <label className="block font-semibold">{words.about2}<textarea name="message" rows={5} maxLength={2000} className={`${box} resize-y`} /></label>
      <p id={hint} className="text-soft">{off ? words.preview : privacy}</p>
      <p role="alert" className="font-semibold text-error empty:hidden">{problem}</p>
      <button type="submit" disabled={busy || off} className="min-h-13 justify-self-start rounded-(--button-corner) bg-(--accent) px-7 text-[18px] font-semibold text-(--on-accent) hover:underline disabled:opacity-50">{busy ? words.sending : words.applySend}</button>
    </form>
  );
}
