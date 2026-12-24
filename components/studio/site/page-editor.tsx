"use client";

import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import type { DraftPage } from "@/lib/platform/site/data";
import { most, pagePath, sectionNames } from "@/lib/platform/site/rules";
import { newSection } from "@/lib/platform/site/start";
import { type Around, templates } from "@/lib/platform/site/templates";
import type { Section, SectionType, SiteImage } from "@/lib/platform/site/types";
import { Badge, Button, ButtonLink, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { useUnsaved } from "../use-unsaved";
import { BothField, FrenchOn, type PageChoice, Pick, Tick } from "./fields";
import { PhotoLibrary } from "./image-picker";
import { LivePreview, showPreview } from "./live-preview";
import { RowList } from "./row-list";
import { SearchFields } from "./search-fields";
import { type Choices, SectionFields } from "./section-fields";
import { useHistory } from "./use-history";

const kinds = Object.entries(sectionNames) as [SectionType, string][];
const asPage = (page: Omit<DraftPage, "revision">) => ({ page });

type Props = { handle: string; start: DraftPage; images: SiteImage[]; french: boolean; site: string; address: string; around: Around } & Choices;
export function PageEditor({ handle, start, images, french, site, address, around, ...choices }: Props) {
  const [{ revision: first, ...rest }] = useState(start);
  const { now: page, change, undo, redo, canUndo, canRedo } = useHistory(rest);
  // What the server has. The page is unsaved whenever it isn't this very object, so undoing back to it counts as saved.
  const [saved, setSaved] = useState(page);
  const [revision, setRevision] = useState(first);
  const [open, setOpen] = useState<string[]>(start.sections.length === 1 ? [start.sections[0].id] : []);
  const [at, setAt] = useState("");
  const [kind, setKind] = useState<SectionType>("text");
  const [layout, setLayout] = useState<string>(templates.find((one) => one.kind === start.kind)?.id ?? templates[0].id);
  const [said, setSaid] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const { send, busy, problem } = useSend();
  const unsaved = useUnsaved();
  const changed = page !== saved;
  const set = (part: Partial<typeof page>, about = Object.keys(part).join()) => { change((now) => ({ ...now, ...part }), about); setSaid(""); };
  const setSections = (sections: Section[], about = "") => { change((now) => ({ ...now, sections }), about); setSaid(""); };

  useEffect(() => {
    if (changed) unsaved.touch();
    else unsaved.clear();
  }, [changed, unsaved]);
  // Only wide screens have room for it beside the fields. Elsewhere it waits for its button.
  useEffect(() => { if (matchMedia("(min-width: 1280px)").matches) setPreviewing(true); }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const answer = await send<{ revision: number }>("PUT", `${handle}/site/pages/${page.id}`, { ...page, revision });
    // Something typed while saving is still unsaved, because `page` has moved on by then.
    if (answer) { setSaved(page); setRevision(answer.revision); setSaid(""); }
  };
  const show = useCallback((id: string) => { setOpen((all) => (all.includes(id) ? all : [...all, id])); setAt(id); }, []);
  /** Opens a section someone pressed in the preview, and takes the keyboard there. */
  const pick = useCallback((id: string) => {
    show(id);
    requestAnimationFrame(() => { const button = document.getElementById(`edit-${id}`); button?.scrollIntoView({ block: "center" }); button?.focus({ preventScroll: true }); });
  }, [show]);
  const add = () => {
    const section = newSection(kind);
    setSections([...page.sections, section]);
    show(section.id);
  };
  const duplicate = (section: Section, i: number) => {
    const copy = { ...section, id: crypto.randomUUID() };
    setSections([...page.sections.slice(0, i + 1), copy, ...page.sections.slice(i + 1)]);
    show(copy.id);
    setSaid("Copied below.");
  };
  const copyTo = async (section: Section, to: PageChoice) => {
    if (await send("POST", `${handle}/site/pages/${to.id}/sections`, { section }, false)) setSaid(`Copied to the end of “${to.name}”.`);
  };
  const useLayout = () => {
    const chosen = templates.find((one) => one.id === layout);
    if (!chosen) return;
    setSections(chosen.sections(around));
    setOpen([]);
    setSaid("Replace the words in square brackets. Undo brings back what was here.");
  };
  const remove = async () => {
    if (confirm(`Delete the page “${page.name.en}”? Visitors keep seeing it until you publish.`) && (await send("DELETE", `${handle}/site/pages/${page.id}`, undefined, false))) location.assign(`/studio/${handle}/site`);
  };
  const others = useMemo(() => choices.pages.filter((p) => p.id !== start.id), [choices.pages, start.id]);
  const full = page.sections.length >= most.sections;

  return (
    <FrenchOn value={french}>
      <PhotoLibrary handle={handle} start={images}>
        <div className={previewing ? "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}>
          {/* The photo window has its own form, so this can't be one. */}
          <div className="grid gap-5">
            <Card title="Sections">
              <div className="grid gap-5">
                <RowList
                  rows={page.sections} keyOf={(s) => s.id} name={(s) => `${sectionNames[s.type]}${s.heading.en ? `: ${s.heading.en}` : ""}`} empty="This page has no sections. Add the first one below, or use a ready-made layout."
                  // Moving a row is a step of its own. Typing in one is not.
                  onChange={(sections) => setSections(sections, sections.every((s, i) => s.id === page.sections[i].id) ? "typing" : "")}
                  onRemove={(s) => { setSections(page.sections.filter((x) => x.id !== s.id)); setSaid("Removed. Undo brings it back."); }}
                >
                  {(section, i, changeRow) => {
                    const isOpen = open.includes(section.id);
                    const about = sectionNames[section.type];
                    return (
                      <>
                        <div className="-ml-2 flex flex-wrap items-center gap-x-1">
                          <TextButton id={`edit-${section.id}`} aria-expanded={isOpen} onClick={() => (isOpen ? setOpen(open.filter((id) => id !== section.id)) : show(section.id))}>{isOpen ? "Close" : "Edit"}<span className="sr-only"> {about}</span></TextButton>
                          {!full && <TextButton onClick={() => duplicate(section, i)}>Duplicate<span className="sr-only"> {about}</span></TextButton>}
                          <TextButton onClick={() => changeRow({ ...section, hidden: section.hidden ? undefined : true })}>{section.hidden ? "Show" : "Hide"}<span className="sr-only"> {about}</span></TextButton>
                          {others.length > 0 && (
                            <select aria-label={`Copy ${about} to another page`} value="" disabled={busy} onChange={(e) => { const to = others.find((p) => p.id === e.target.value); if (to) void copyTo(section, to); }} className="min-h-11 max-w-[170px] cursor-pointer rounded-[10px] bg-transparent px-1 font-semibold underline decoration-line underline-offset-4">
                              <option value="">Copy to…</option>
                              {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                          )}
                          {section.hidden && <Badge tone="warn">Hidden from visitors</Badge>}
                        </div>
                        {isOpen && <SectionFields section={section} onChange={changeRow} {...choices} />}
                      </>
                    );
                  }}
                </RowList>
                {!full && (
                  <div className="flex flex-wrap items-end gap-3"><div className="min-w-[200px]"><Pick label="New section" value={kind} options={kinds} onChange={setKind} /></div><Button look="quiet" onClick={add}>Add section</Button></div>
                )}
                <details>
                  <summary className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Use a ready-made layout</summary>
                  <div className="grid gap-3 pt-2">
                    <div className="flex flex-wrap items-end gap-3"><div className="min-w-[200px]"><Pick label="Layout" value={layout} options={templates.map(({ id, name }) => [id, name] as const)} onChange={setLayout} /></div><Button look="quiet" onClick={useLayout}>Use this layout</Button></div>
                    <p className="text-soft">{`${templates.find((one) => one.id === layout)?.words} It takes the place of the sections above. Words to replace are in square brackets, and the site can’t be published until they are gone.`}</p>
                  </div>
                </details>
              </div>
            </Card>
            <Card title="Page details">
              <div className="grid gap-5">
                <BothField label="Name in the menu" required value={page.name} max={40} onChange={(name) => set({ name })} />
                {page.kind !== "home" && <Input label={`Address: /m/${handle}/`} value={page.slug} maxLength={60} autoCapitalize="none" spellCheck={false} onChange={(e) => set({ slug: e.target.value.toLowerCase() })} />}
                <Tick label="Show in the menu" on={page.inMenu} onChange={(inMenu) => set({ inMenu })} />
                {page.kind !== "home" && <TextButton className="-ml-2 justify-self-start text-error" disabled={busy} onClick={remove}>Delete this page</TextButton>}
              </div>
            </Card>
            <SearchFields page={page} site={site} address={address + pagePath(handle, page.slug)} onChange={(part) => set(part)} />
            <form onSubmit={save} className="sticky bottom-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[24px] border-2 border-line bg-page p-3">
              <Button type="submit" look="red" disabled={busy || !changed}>{busy ? "Saving…" : "Save draft"}</Button>
              <TextButton disabled={!canUndo} onClick={undo}>Undo</TextButton>
              <TextButton disabled={!canRedo} onClick={redo}>Redo</TextButton>
              <TextButton aria-pressed={previewing} onClick={() => { setPreviewing(!previewing); if (!previewing) showPreview(); }}>{previewing ? "Hide preview" : "Show preview"}</TextButton>
              <ButtonLink look="quiet" small href={`/m/${handle}${saved.slug && `/${saved.slug}`}?draft=1`} target="_blank">Open<span className="sr-only"> the saved draft in a new tab</span></ButtonLink>
              <p role="status" className="text-sm">{said || (changed ? "Not saved yet." : "Saved. Visitors see it after you publish.")}</p>
              <Problem>{problem}</Problem>
            </form>
          </div>
          {previewing && <div className="max-xl:order-first xl:sticky xl:top-4"><LivePreview handle={handle} path={saved.slug} about={page.id} value={page} body={asPage} at={at} onPick={pick} /></div>}
        </div>
      </PhotoLibrary>
    </FrenchOn>
  );
}
