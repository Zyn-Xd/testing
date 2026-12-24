"use client";

import type { ReactNode } from "react";
import { most } from "@/lib/platform/site/rules";
import type { Section, SectionOf, SectionType, Tone } from "@/lib/platform/site/types";
import { Button, Input } from "../ui";
import type { Both } from "@/lib/types";
import { BothField, ButtonFields, type PageChoice, Pick, Tick } from "./fields";
import { ImagePicker } from "./image-picker";
import { RowList } from "./row-list";

const empty = () => ({ en: "", fr: "" });
const tones: [Tone, string][] = [["plain", "Page colour"], ["tinted", "Soft tint"], ["strong", "Strong colour"]];

export type Choices = { pages: PageChoice[]; models: PageChoice[]; boards: string[] };
type Props<T extends SectionType> = { value: SectionOf<T>; set: (part: Partial<SectionOf<T>>) => void } & Choices;

const Opening = ({ value: s, set, pages }: Props<"opening">) => (
  <>
    <BothField label="Text" area value={s.text} max={400} onChange={(text) => set({ text })} />
    <Pick label="Layout" value={s.layout} options={[["words", "Words only"], ["beside", "Photo beside the words"], ["wide", "Wide photo above the words"]]} onChange={(layout) => set({ layout })} />
    {s.layout !== "words" && <ImagePicker label="photo" value={s.image} onChange={(image) => set({ image })} />}
    <ButtonFields value={s.button} pages={pages} onChange={(button) => set({ button })} />
  </>
);
const Text = ({ value: s, set }: Props<"text">) => (
  <>
    <BothField label="Text (an empty line starts a new paragraph)" area value={s.body} max={6000} onChange={(body) => set({ body })} />
    <ImagePicker label="photo (optional)" value={s.image} onChange={(image) => set({ image })} />
    {s.image && <Pick label="Photo’s side on wide screens" value={s.side} options={[["left", "Left"], ["right", "Right"]]} onChange={(side) => set({ side })} />}
    <Pick label="Background" value={s.tone} options={tones} onChange={(tone) => set({ tone })} />
  </>
);
const Photos = ({ value: s, set }: Props<"photos">) => (
  <>
    <Pick label="Layout" value={s.layout} options={[["even", "All the same shape"], ["natural", "Each photo’s own shape"], ["row", "One row that slides sideways"]]} onChange={(layout) => set({ layout })} />
    <RowList rows={s.photos} name={(_, i) => `Photo ${i + 1}`} empty="No photos yet. Choose the first one below." onChange={(photos) => set({ photos })} onRemove={(_, i) => set({ photos: s.photos.filter((__, n) => n !== i) })}>
      {(photo, _, change) => (
        <div className="grid gap-3">
          <ImagePicker label="photo" clearable={false} value={photo.image} onChange={(image) => change({ ...photo, image })} />
          <BothField label="Caption (optional)" value={photo.caption} max={160} onChange={(caption) => change({ ...photo, caption })} />
        </div>
      )}
    </RowList>
    {s.photos.length < most.photos && <ImagePicker key={s.photos.length} label="a photo to add" value="" onChange={(image) => set({ photos: [...s.photos, { image, caption: empty() }] })} />}
  </>
);
const Models = ({ value: s, set, models, boards, pages }: Props<"models">) => (
  <>
    <BothField label="Introduction (optional)" area value={s.intro} max={600} onChange={(intro) => set({ intro })} />
    <Pick label="Show" value={s.show} options={[["all", "Everyone chosen for the website"], ["board", "One board"], ["some", "Only the ones I pick"]]} onChange={(show) => set({ show, ...(show === "board" && !s.board && { board: boards[0] ?? "" }) })} />
    {s.show === "board" && (boards.length ? <Pick label="Board" value={s.board ?? ""} options={(s.board && !boards.includes(s.board) ? [s.board, ...boards] : boards).map((name) => [name, name] as const)} onChange={(board) => set({ board })} /> : <p className="text-soft">Nobody is on a board yet. Put models on one in the Models tab.</p>)}
    {s.show === "some" && models.length > 0 && (
      <fieldset><legend className="font-semibold">Models in this section</legend>
        <div className="grid sm:grid-cols-2">{models.map((m) => <Tick key={m.id} label={m.name} on={s.models.includes(m.id)} onChange={(on) => set({ models: on ? [...s.models, m.id] : s.models.filter((id) => id !== m.id) })} />)}</div>
      </fieldset>
    )}
    <p className="text-soft">{models.length ? "The order, and who can be shown at all, is set in the Models tab." : "Nobody is chosen for the website yet. Do that in the Models tab."}</p>
    <Pick label="Show at most" value={String(s.limit ?? 0)} options={[["0", "Everyone"], ...[3, 4, 6, 8, 12, 24].map((n) => [String(n), `The first ${n}`] as [string, string]), ...(s.limit && ![3, 4, 6, 8, 12, 24].includes(s.limit) ? [[String(s.limit), `The first ${s.limit}`] as [string, string]] : [])]} onChange={(limit) => set({ limit: Number(limit) || undefined })} />
    <Tick label="Let visitors filter by name, height, hair and eyes" on={s.filters === true} onChange={(on) => set({ filters: on || undefined })} />
    {s.filters && <p className="text-soft">Filters only use measurements you already show on the website. They appear when there is something to choose between.</p>}
    <ButtonFields value={s.button ?? { label: empty(), to: "" }} pages={pages} onChange={(button) => set({ button })} />
  </>
);
const Facts = ({ value: s, set }: Props<"facts">) => (
  <>
    <RowList rows={s.facts} name={(f, i) => f.label.en || `Fact ${i + 1}`} empty="No facts yet. A fact is a name and a value, like “Based in” and “Leeds”." onChange={(facts) => set({ facts })} onRemove={(_, i) => set({ facts: s.facts.filter((__, n) => n !== i) })}>
      {(fact, _, change) => <div className="grid gap-3"><BothField label="Name" value={fact.label} max={60} onChange={(label) => change({ ...fact, label })} /><BothField label="Value" value={fact.value} max={80} onChange={(value) => change({ ...fact, value })} /></div>}
    </RowList>
    {s.facts.length < most.facts && <Button look="quiet" small className="justify-self-start" onClick={() => set({ facts: [...s.facts, { label: empty(), value: empty() }] })}>Add a fact</Button>}
    <Pick label="Background" value={s.tone} options={tones} onChange={(tone) => set({ tone })} />
  </>
);
const Questions = ({ value: s, set }: Props<"questions">) => (
  <>
    <RowList rows={s.questions} name={(q, i) => q.q.en || `Question ${i + 1}`} empty="No questions yet. Add one people often ask." onChange={(questions) => set({ questions })} onRemove={(_, i) => set({ questions: s.questions.filter((__, n) => n !== i) })}>
      {(row, _, change) => <div className="grid gap-3"><BothField label="Question" value={row.q} max={200} onChange={(q) => change({ ...row, q })} /><BothField label="Answer" area value={row.a} max={1500} onChange={(a) => change({ ...row, a })} /></div>}
    </RowList>
    {s.questions.length < most.questions && <Button look="quiet" small className="justify-self-start" onClick={() => set({ questions: [...s.questions, { q: empty(), a: empty() }] })}>Add a question</Button>}
  </>
);
const Quotes = ({ value: s, set }: Props<"quotes">) => (
  <>
    <p className="text-soft">Only use words someone really said, with their permission to publish them.</p>
    <RowList rows={s.quotes} name={(q, i) => q.who || `Quote ${i + 1}`} empty="No quotes yet. Add what a client said about working with you." onChange={(quotes) => set({ quotes })} onRemove={(_, i) => set({ quotes: s.quotes.filter((__, n) => n !== i) })}>
      {(row, _, change) => (
        <div className="grid gap-3">
          <BothField label="What they said" area value={row.words} max={600} onChange={(words) => change({ ...row, words })} />
          <Input label="Who said it" value={row.who} maxLength={80} onChange={(e) => change({ ...row, who: e.target.value })} />
          <BothField label="Their job or company (optional)" value={row.role} max={100} onChange={(role) => change({ ...row, role })} />
        </div>
      )}
    </RowList>
    {s.quotes.length < most.quotes && <Button look="quiet" small className="justify-self-start" onClick={() => set({ quotes: [...s.quotes, { words: empty(), who: "", role: empty() }] })}>Add a quote</Button>}
    <Pick label="Background" value={s.tone} options={tones} onChange={(tone) => set({ tone })} />
  </>
);
const Contact = ({ value: s, set }: Props<"contact">) => (
  <>
    <BothField label="Introduction (optional)" area value={s.intro} max={600} onChange={(intro) => set({ intro })} />
    <Tick label="Ask for a company" on={s.askCompany} onChange={(askCompany) => set({ askCompany })} />
    <Tick label="Ask for a date" on={s.askDay} onChange={(askDay) => set({ askDay })} />
    <BothField label="Thank-you message (optional)" value={s.thanks} max={300} onChange={(thanks) => set({ thanks })} />
    <p className="text-soft">Messages arrive in the Messages tab. No email is sent.</p>
  </>
);
const Action = ({ value: s, set, pages }: Props<"action">) => (
  <>
    <BothField label="Text (optional)" area value={s.text} max={400} onChange={(text) => set({ text })} />
    <ButtonFields value={s.button} pages={pages} onChange={(button) => set({ button })} />
    <Pick label="Background" value={s.tone} options={tones} onChange={(tone) => set({ tone })} />
  </>
);

/** Rows that can be added, moved and taken out, each with fields of its own. */
function Rows<T>({ rows, most: limit, make, word, name, empty: none, onChange, children }: { rows: T[]; most: number; make: () => T; word: string; name: (row: T, index: number) => string; empty: string; onChange: (rows: T[]) => void; children: (row: T, change: (part: Partial<T>) => void) => ReactNode }) {
  return (
    <>
      <RowList rows={rows} name={name} empty={none} onChange={onChange} onRemove={(_, i) => onChange(rows.filter((__, n) => n !== i))}>
        {(row, _, change) => <div className="grid gap-3">{children(row, (part) => change({ ...row, ...part }))}</div>}
      </RowList>
      {rows.length < limit && <Button look="quiet" small className="justify-self-start" onClick={() => onChange([...rows, make()])}>{`Add ${word}`}</Button>}
    </>
  );
}
const Intro = ({ value, set }: { value: Both; set: (part: { intro: Both }) => void }) => <BothField label="Introduction (optional)" area value={value} max={600} onChange={(intro) => set({ intro })} />;
const Background = ({ value, set }: { value: Tone; set: (part: { tone: Tone }) => void }) => <Pick label="Background" value={value} options={tones} onChange={(tone) => set({ tone })} />;
const Count = ({ value, max, set }: { value: number; max: number; set: (part: { count: number }) => void }) => <Pick label="Show at most" value={String(value)} options={Array.from({ length: max }, (_, i) => [String(i + 1), String(i + 1)] as const)} onChange={(count) => set({ count: Number(count) })} />;

const Statement = ({ value: s, set }: Props<"statement">) => (
  <>
    <BothField label="The statement" area value={s.words} max={400} onChange={(words) => set({ words })} />
    <p className="text-soft">One or two sentences. They are set very large, so fewer words work better. The heading sits beside them on a wide screen, and can stay empty.</p>
    <Pick label="Where the words sit" value={s.align} options={[["left", "Left"], ["centre", "Centre"]]} onChange={(align) => set({ align })} />
    <Background value={s.tone} set={set} />
  </>
);
const Split = ({ value: s, set, pages }: Props<"split">) => (
  <>
    <BothField label="Text (an empty line starts a new paragraph)" area value={s.body} max={1500} onChange={(body) => set({ body })} />
    <ImagePicker label="photo" value={s.image} onChange={(image) => set({ image })} />
    <Pick label="Photo’s side on wide screens" value={s.side} options={[["left", "Left"], ["right", "Right"]]} onChange={(side) => set({ side })} />
    <ButtonFields value={s.button} pages={pages} onChange={(button) => set({ button })} />
    <Background value={s.tone} set={set} />
  </>
);
const Services = ({ value: s, set }: Props<"services">) => (
  <>
    <Intro value={s.intro} set={set} />
    <Pick label="Layout" value={s.layout} options={[["list", "A list with lines"], ["cards", "Photos with words under them"]]} onChange={(layout) => set({ layout })} />
    <Rows rows={s.services} most={most.services} make={() => ({ name: empty(), text: empty(), image: "" })} word="a service" name={(one, i) => one.name.en || `Service ${i + 1}`} empty="Nothing yet. Add something you do." onChange={(services) => set({ services })}>
      {(one, change) => <><BothField label="Name" value={one.name} max={100} onChange={(name) => change({ name })} /><BothField label="About it (optional)" area value={one.text} max={800} onChange={(text) => change({ text })} /><ImagePicker label="photo (optional)" value={one.image} onChange={(image) => change({ image })} /></>}
    </Rows>
  </>
);
const Steps = ({ value: s, set }: Props<"steps">) => (
  <>
    <Intro value={s.intro} set={set} />
    <Rows rows={s.steps} most={most.steps} make={() => ({ name: empty(), text: empty() })} word="a step" name={(one, i) => one.name.en || `Step ${i + 1}`} empty="No steps yet. Add what happens first." onChange={(steps) => set({ steps })}>
      {(one, change) => <><BothField label="What happens" value={one.name} max={100} onChange={(name) => change({ name })} /><BothField label="More about it (optional)" area value={one.text} max={600} onChange={(text) => change({ text })} /></>}
    </Rows>
    <Background value={s.tone} set={set} />
  </>
);
const Team = ({ value: s, set }: Props<"team">) => (
  <>
    <Intro value={s.intro} set={set} />
    <Rows rows={s.people} most={most.people} make={() => ({ name: "", role: empty(), text: empty(), image: "" })} word="a person" name={(one, i) => one.name || `Person ${i + 1}`} empty="Nobody yet. Add someone who works with you, if they are happy to be shown." onChange={(people) => set({ people })}>
      {(one, change) => (
        <>
          <Input label="Name" value={one.name} maxLength={80} onChange={(e) => change({ name: e.target.value })} />
          <BothField label="What they do (optional)" value={one.role} max={100} onChange={(role) => change({ role })} />
          <BothField label="About them (optional)" area value={one.text} max={600} onChange={(text) => change({ text })} />
          <ImagePicker label="photo (optional)" value={one.image} onChange={(image) => change({ image })} />
        </>
      )}
    </Rows>
  </>
);
const Clients = ({ value: s, set }: Props<"clients">) => (
  <>
    <p className="text-soft">Only name clients you have really worked with, and who are happy to be named.</p>
    <Intro value={s.intro} set={set} />
    <Rows rows={s.clients} most={most.clients} make={() => ({ name: "", image: "" })} word="a client" name={(one, i) => one.name || `Client ${i + 1}`} empty="No clients yet." onChange={(clients) => set({ clients })}>
      {(one, change) => <><Input label="Name" value={one.name} maxLength={80} onChange={(e) => change({ name: e.target.value })} /><ImagePicker label="logo (optional)" value={one.image} onChange={(image) => change({ image })} /></>}
    </Rows>
    <Background value={s.tone} set={set} />
  </>
);
const weekdays = [["Monday", "Lundi"], ["Tuesday", "Mardi"], ["Wednesday", "Mercredi"], ["Thursday", "Jeudi"], ["Friday", "Vendredi"], ["Saturday", "Samedi"], ["Sunday", "Dimanche"]];
const Hours = ({ value: s, set }: Props<"hours">) => (
  <>
    <BothField label="Address (optional)" area value={s.address} max={300} onChange={(address) => set({ address })} />
    <Rows rows={s.days} most={most.days} make={() => ({ name: empty(), hours: empty() })} word="a row" name={(one, i) => one.name.en || `Row ${i + 1}`} empty="No opening hours. Add a row, or all seven days at once." onChange={(days) => set({ days })}>
      {(one, change) => <><BothField label="Day or days" value={one.name} max={40} onChange={(name) => change({ name })} /><BothField label="Hours, such as 9:30 to 18:00, or Closed" value={one.hours} max={60} onChange={(hours) => change({ hours })} /></>}
    </Rows>
    {!s.days.length && <Button look="quiet" small className="justify-self-start" onClick={() => set({ days: weekdays.map(([en, fr]) => ({ name: { en, fr }, hours: empty() })) })}>Add all seven days</Button>}
    <BothField label="Anything else, such as holidays (optional)" area value={s.note} max={300} onChange={(note) => set({ note })} />
    <Background value={s.tone} set={set} />
  </>
);
const News = ({ value: s, set }: Props<"news">) => (
  <>
    <Intro value={s.intro} set={set} />
    <Count value={s.count} max={6} set={set} />
    <p className="text-soft">Shows the newest pieces from the News tab. While nothing is out, visitors don’t see this section.</p>
  </>
);
const Calls = ({ value: s, set }: Props<"calls">) => (
  <>
    <Intro value={s.intro} set={set} />
    <Count value={s.count} max={12} set={set} />
    <p className="text-soft">Shows roles you advertise from a casting, each with a link to its form. When there are none, visitors don’t see this section.</p>
  </>
);

export function SectionFields({ section, onChange, ...choices }: { section: Section; onChange: (section: Section) => void } & Choices) {
  const set = (part: Partial<Section>) => onChange({ ...section, ...part } as Section);
  const fields = () => {
    switch (section.type) {
      case "opening": return <Opening value={section} set={set} {...choices} />;
      case "text": return <Text value={section} set={set} {...choices} />;
      case "photos": return <Photos value={section} set={set} {...choices} />;
      case "models": return <Models value={section} set={set} {...choices} />;
      case "facts": return <Facts value={section} set={set} {...choices} />;
      case "questions": return <Questions value={section} set={set} {...choices} />;
      case "quotes": return <Quotes value={section} set={set} {...choices} />;
      case "contact": return <Contact value={section} set={set} {...choices} />;
      case "action": return <Action value={section} set={set} {...choices} />;
      case "statement": return <Statement value={section} set={set} {...choices} />;
      case "split": return <Split value={section} set={set} {...choices} />;
      case "services": return <Services value={section} set={set} {...choices} />;
      case "steps": return <Steps value={section} set={set} {...choices} />;
      case "team": return <Team value={section} set={set} {...choices} />;
      case "clients": return <Clients value={section} set={set} {...choices} />;
      case "hours": return <Hours value={section} set={set} {...choices} />;
      case "news": return <News value={section} set={set} {...choices} />;
      case "calls": return <Calls value={section} set={set} {...choices} />;
    }
  };
  return <div className="mt-3 grid gap-5"><BothField label="Heading" value={section.heading} max={120} onChange={(heading) => set({ heading })} />{fields()}</div>;
}
