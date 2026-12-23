"use client";

import { most } from "@/lib/platform/site/rules";
import type { Section, SectionOf, SectionType, Tone } from "@/lib/platform/site/types";
import { Button, Input } from "../ui";
import { BothField, ButtonFields, type PageChoice, Pick, Tick } from "./fields";
import { ImagePicker } from "./image-picker";
import { RowList } from "./row-list";

const empty = () => ({ en: "", fr: "" });
const tones: [Tone, string][] = [["plain", "Page colour"], ["tinted", "Soft tint"], ["strong", "Strong colour"]];

export type Choices = { pages: PageChoice[]; models: PageChoice[] };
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
    <Pick label="Layout" value={s.layout} options={[["even", "All the same shape"], ["natural", "Each photo’s own shape"]]} onChange={(layout) => set({ layout })} />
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
const Models = ({ value: s, set, models }: Props<"models">) => (
  <>
    <BothField label="Introduction (optional)" area value={s.intro} max={600} onChange={(intro) => set({ intro })} />
    <Pick label="Show" value={s.show} options={[["all", "Everyone chosen for the website"], ["some", "Only some of them"]]} onChange={(show) => set({ show })} />
    {s.show === "some" && models.length > 0 && (
      <fieldset><legend className="font-semibold">Models in this section</legend>
        <div className="grid sm:grid-cols-2">{models.map((m) => <Tick key={m.id} label={m.name} on={s.models.includes(m.id)} onChange={(on) => set({ models: on ? [...s.models, m.id] : s.models.filter((id) => id !== m.id) })} />)}</div>
      </fieldset>
    )}
    <p className="text-soft">{models.length ? "The order, and who can be shown at all, is set in the Models tab." : "Nobody is chosen for the website yet. Do that in the Models tab."}</p>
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
    }
  };
  return <div className="mt-3 grid gap-5"><BothField label="Heading" value={section.heading} max={120} onChange={(heading) => set({ heading })} />{fields()}</div>;
}
