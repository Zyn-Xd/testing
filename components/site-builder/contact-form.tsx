"use client";

import { type ComponentProps, type FormEvent, useEffect, useId, useRef, useState } from "react";
import type { siteWords } from "@/lib/platform/site/words";
import type { Lang } from "@/lib/types";

const box = "mt-2 block w-full rounded-[min(var(--corner),14px)] border-2 border-ink bg-page px-4 py-3 text-[17px] font-normal text-ink";
const Field = ({ label, ...rest }: ComponentProps<"input"> & { label: string }) => <label className="block font-semibold">{label}<input className={`${box} min-h-13`} {...rest} /></label>;

type Props = {
  action: string; lang: Lang; slug: string; words: (typeof siteWords)[Lang]; askCompany: boolean; askDay: boolean; thanks: string; privacy: string;
  /** Switched off in a preview. */
  off: boolean;
  sent: "yes" | "no" | null;
  /** The model they are asking about. */
  about?: { id: string; name: string };
};

/** A plain form that also works before, or without, JavaScript. With it, problems show in place and nothing typed is lost. */
export function ContactForm({ action, lang, slug, words, askCompany, askDay, thanks, privacy, off, sent, about }: Props) {
  const [done, setDone] = useState(sent === "yes");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(sent === "no" ? words.failed : "");
  const answer = useRef<HTMLDivElement>(null);
  const hintId = useId();
  useEffect(() => { if (done) answer.current?.focus(); }, [done]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    try {
      const response = await fetch(action, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) });
      if (response.ok) return setDone(true);
      const { error } = (await response.json().catch(() => ({}))) as { error?: string };
      setProblem(response.status === 429 ? words.often : (lang === "en" && error) || words.failed);
    } catch {
      setProblem(words.offline);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div ref={answer} tabIndex={-1} role="status" className="grid gap-5 rounded-(--corner) bg-card p-8 outline-none">
        <p className="text-[22px] leading-snug font-semibold">{thanks}</p>
        <button type="button" onClick={() => setDone(false)} className="min-h-11 justify-self-start font-semibold underline underline-offset-4">{words.again}</button>
      </div>
    );
  }
  return (
    <form method="post" action={action} onSubmit={submit} aria-describedby={hintId} className="grid gap-5">
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="page" value={slug} />
      {about && <><input type="hidden" name="about" value={about.id} /><p className="rounded-(--corner) bg-card px-5 py-4 text-[19px] font-semibold">{words.about.replace("{name}", () => about.name)}</p></>}
      {/* People never see this. Programs that fill in every box do. */}
      <div aria-hidden className="absolute -left-[9999px]"><label>{words.leave}<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <Field label={words.name} name="name" autoComplete="name" maxLength={80} required />
      <Field label={words.email} name="email" type="email" autoComplete="email" maxLength={200} required />
      {askCompany && <Field label={words.company} name="company" autoComplete="organization" maxLength={120} />}
      {askDay && <Field label={words.day} name="day" type="date" />}
      <label className="block font-semibold">{words.message}<textarea name="message" rows={6} maxLength={3000} required className={`${box} resize-y`} /></label>
      <p id={hintId} className="text-soft">{off ? words.preview : privacy}</p>
      <p role="alert" className="font-semibold text-error empty:hidden">{problem}</p>
      <button type="submit" disabled={busy || off} className="min-h-13 justify-self-start rounded-(--button-corner) bg-(--accent) px-7 text-[18px] font-semibold text-(--on-accent) hover:underline disabled:opacity-50">{busy ? words.sending : words.send}</button>
    </form>
  );
}
