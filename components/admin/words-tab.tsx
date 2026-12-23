"use client";

import { type FormEvent, type ReactNode, useState } from "react";
import { jobTypes, photoUrl, slots } from "@/lib/photos";
import type { Both, Content, JobType, Question, Shoot } from "@/lib/types";
import { Button } from "../ui/button";
import { call } from "./api";
import { Area, Input, Panel, Select, TextButton, threeAcross } from "./parts";
import { useAdmin } from "./tools";

const MAX_SHOOTS = 20;
const MAX_QUESTIONS = 12;
const blank = (): Both => ({ en: "", fr: "" });

// Lists get an id each while they are being edited, so moving one keeps its place on screen.
type Item<T> = { id: number; value: T };
let lastId = 0;
const withIds = <T,>(list: T[]): Item<T>[] => list.map((value) => ({ id: ++lastId, value }));

export function WordsTab() {
  const { data, update, say, attempt, unsaved, setUnsaved } = useAdmin();
  const [text, setText] = useState(data.content);
  const [shoots, setShoots] = useState(() => withIds(data.content.jobs));
  const [questions, setQuestions] = useState(() => withIds(data.content.faq));

  const edited = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setUnsaved(true);
  };
  const change = (part: Partial<Content>) => edited(setText)({ ...text, ...part });

  const save = (event: FormEvent) => {
    event.preventDefault();
    void attempt(async () => {
      const { content } = await call<{ content: Content }>("PUT", "content", { ...text, jobs: shoots.map((s) => s.value), faq: questions.map((q) => q.value) });
      setText(content);
      setShoots(withIds(content.jobs));
      setQuestions(withIds(content.faq));
      update((now) => ({ ...now, content }));
      setUnsaved(false);
      say("Saved. The site shows this now.");
    });
  };

  return (
    <Panel title="Words" note="Everything the site says about you. French is optional: where it’s empty, French visitors see the English.">
      <form noValidate onSubmit={save} className="grid max-w-[1000px] gap-11">
        <div className="grid gap-[18px]">
          <div className={threeAcross}>
            <Input label="Name" maxLength={40} value={text.name} onChange={(e) => change({ name: e.target.value })} />
            <Input label="City" maxLength={40} value={text.city} onChange={(e) => change({ city: e.target.value })} />
            <Input label="Instagram" maxLength={40} value={text.instagram} onChange={(e) => change({ instagram: e.target.value })} />
          </div>
          <TwoLanguages label="Opening line" rows={2} max={200} value={text.intro} onChange={(intro) => change({ intro })} />
          <TwoLanguages label="About me" rows={6} max={1200} value={text.about} onChange={(about) => change({ about })} />
          <TwoLanguages label="Languages" max={120} value={text.languages} onChange={(languages) => change({ languages })} />
        </div>
        <EditableList
          title="Shoots" note="Newest first. Each one gets its own page on the site." add="Add a shoot" what="shoot" max={MAX_SHOOTS}
          items={shoots} onChange={edited(setShoots)} name={(shoot) => shoot.title.en}
          create={(): Shoot => ({ year: String(new Date().getFullYear()), title: blank(), short: blank(), story: blank(), type: "Editorial", place: "", looks: "", photos: [] })}
          render={(shoot, set) => <ShootFields shoot={shoot} onChange={set} />}
        />
        <EditableList
          title="Questions" add="Add a question" what="question" max={MAX_QUESTIONS}
          items={questions} onChange={edited(setQuestions)} name={(question) => question.q.en}
          create={(): Question => ({ q: blank(), a: blank() })}
          render={(question, set) => (
            <>
              <TwoLanguages label="Question" max={120} value={question.q} onChange={(q) => set({ ...question, q })} />
              <TwoLanguages label="Answer" rows={3} max={600} value={question.a} onChange={(a) => set({ ...question, a })} />
            </>
          )}
        />
        <div className="sticky bottom-0 flex items-center gap-4 border-t border-line bg-page py-3.5 font-semibold">
          <Button type="submit" look="red">Save words</Button>
          <span role="status">{unsaved && "Not saved yet"}</span>
        </div>
      </form>
    </Panel>
  );
}

function TwoLanguages({ label, value, onChange, rows, max }: { label: string; value: Both; onChange: (value: Both) => void; rows?: number; max: number }) {
  return (
    <div className="grid gap-3.5 sm:grid-cols-2">
      {(["en", "fr"] as const).map((lang) => {
        const shared = { label: lang === "fr" ? `${label} in French` : label, value: value[lang], maxLength: max };
        return rows ? <Area key={lang} rows={rows} {...shared} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} /> : <Input key={lang} {...shared} onChange={(e) => onChange({ ...value, [lang]: e.target.value })} />;
      })}
    </div>
  );
}

type ListProps<T> = {
  title: string; note?: string; add: string; what: string; max: number;
  items: Item<T>[]; onChange: (items: Item<T>[]) => void;
  name: (value: T) => string; create: () => T; render: (value: T, set: (value: T) => void) => ReactNode;
};

/** A list whose items can be opened, changed, moved, added and deleted. */
function EditableList<T>({ title, note, add, what, max, items, onChange, name, create, render }: ListProps<T>) {
  const { confirm } = useAdmin();
  const [open, setOpen] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  const remove = async (id: number) => {
    if (await confirm(`Delete this ${what}? It leaves the site when you save.`)) onChange(items.filter((item) => item.id !== id));
  };
  return (
    <div className="grid gap-[18px]">
      <h3>{title}</h3>
      {note && <p>{note}</p>}
      <div className="grid gap-2.5">
        {items.map(({ id, value }, i) => (
          <div key={id} className="rounded-3xl bg-card px-[22px] py-1.5">
            <button type="button" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)} className="flex min-h-[52px] w-full items-center justify-between gap-4 text-left font-semibold">
              <span className="[overflow-wrap:anywhere]">{name(value) || `New ${what}`}</span>
              <span className="underline underline-offset-4">{open === id ? "Close" : "Edit"}</span>
            </button>
            {open === id && (
              <div className="grid gap-[18px] pt-2 pb-4">
                {render(value, (next) => onChange(items.map((item) => (item.id === id ? { id, value: next } : item))))}
                <div className="flex flex-wrap gap-2.5">
                  <TextButton disabled={i === 0} onClick={() => move(i, i - 1)}>Move up</TextButton>
                  <TextButton disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>Move down</TextButton>
                  <TextButton onClick={() => remove(id)}>Delete</TextButton>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      <Button look="quiet" className="justify-self-start" disabled={items.length >= max} onClick={() => { const [item] = withIds([create()]); onChange([...items, item]); setOpen(item.id); }}>{add}</Button>
    </div>
  );
}

function ShootFields({ shoot, onChange }: { shoot: Shoot; onChange: (shoot: Shoot) => void }) {
  const { data } = useAdmin();
  const change = (part: Partial<Shoot>) => onChange({ ...shoot, ...part });
  return (
    <>
      <div className={threeAcross}>
        <Input label="Year" maxLength={12} value={shoot.year} onChange={(e) => change({ year: e.target.value })} />
        <Select label="Type of work" options={jobTypes.map((j) => j.type)} value={shoot.type} onChange={(e) => change({ type: e.target.value as JobType })} />
        <Input label="Place" maxLength={60} value={shoot.place} onChange={(e) => change({ place: e.target.value })} />
        <Input label="Number of looks" maxLength={12} value={shoot.looks} onChange={(e) => change({ looks: e.target.value })} />
      </div>
      <TwoLanguages label="Title" max={80} value={shoot.title} onChange={(title) => change({ title })} />
      <TwoLanguages label="Short line" max={120} value={shoot.short} onChange={(short) => change({ short })} />
      <TwoLanguages label="Story" rows={5} max={2000} value={shoot.story} onChange={(story) => change({ story })} />
      <fieldset>
        <legend className="mb-2.5 font-semibold">Photos, in the order you pick them</legend>
        <div className="flex flex-wrap gap-2.5">
          {slots.map(({ key, label }) => {
            const place = shoot.photos.indexOf(key);
            return (
              <label key={key} title={label} className="relative h-[94px] w-[74px] cursor-pointer overflow-hidden rounded-[14px] has-checked:ring-4 has-checked:ring-red has-focus-visible:outline-3 has-focus-visible:outline-offset-5">
                <input type="checkbox" aria-label={label} checked={place >= 0} onChange={() => change({ photos: place >= 0 ? shoot.photos.filter((p) => p !== key) : [...shoot.photos, key] })} className="peer absolute inset-0 size-full cursor-pointer opacity-0" />
                <img src={photoUrl(key, data.photos, "small")} alt="" loading="lazy" className="size-full object-cover object-[50%_20%] opacity-45 peer-checked:opacity-100" />
                {place >= 0 && <span aria-hidden className="absolute bottom-1 left-1 grid size-6 place-items-center rounded-full bg-red text-sm font-semibold text-plum">{place + 1}</span>}
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
