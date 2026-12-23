"use client";

import { type FormEvent, useEffect, useState } from "react";
import type { DraftPage } from "@/lib/platform/site/data";
import { most, sectionNames } from "@/lib/platform/site/rules";
import { newSection } from "@/lib/platform/site/start";
import type { SectionType, SiteImage } from "@/lib/platform/site/types";
import { Button, ButtonLink, Card, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { BothField, FrenchOn, Pick, Tick } from "./fields";
import { PhotoLibrary } from "./image-picker";
import { RowList } from "./row-list";
import { type Choices, SectionFields } from "./section-fields";

const kinds = Object.entries(sectionNames) as [SectionType, string][];

export function PageEditor({ handle, start, images, french, ...choices }: { handle: string; start: DraftPage; images: SiteImage[]; french: boolean } & Choices) {
  const [page, setPage] = useState(start);
  const [changed, setChanged] = useState(false);
  const [open, setOpen] = useState<string[]>(start.sections.length === 1 ? [start.sections[0].id] : []);
  const [kind, setKind] = useState<SectionType>("text");
  const { send, busy, problem } = useSend();
  const set = (part: Partial<DraftPage>) => { setPage((now) => ({ ...now, ...part })); setChanged(true); };

  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [changed]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const sent = page;
    const answer = await send<{ revision: number }>("PUT", `${handle}/site/pages/${page.id}`, sent);
    if (!answer) return;
    // Something typed while saving is still unsaved.
    setPage((now) => { if (now === sent) setChanged(false); return { ...now, revision: answer.revision }; });
  };
  const add = () => {
    const section = newSection(kind);
    set({ sections: [...page.sections, section] });
    setOpen((all) => [...all, section.id]);
  };
  const remove = async () => {
    if (confirm(`Delete the page “${page.name.en}”? Visitors keep seeing it until you publish.`) && (await send("DELETE", `${handle}/site/pages/${page.id}`, undefined, false))) location.assign(`/studio/${handle}/site`);
  };

  return (
    <FrenchOn value={french}>
      <PhotoLibrary handle={handle} start={images}>
        {/* The photo window has its own form, so this can't be one. */}
        <div className="grid gap-5">
          <Card title="Sections">
            <div className="grid gap-5">
              <RowList
                rows={page.sections} keyOf={(s) => s.id} name={(s) => `${sectionNames[s.type]}${s.heading.en ? `: ${s.heading.en}` : ""}`} empty="This page has no sections. Add the first one below."
                onChange={(sections) => set({ sections })}
                onRemove={(s) => { if (confirm("Remove this section?")) set({ sections: page.sections.filter((x) => x.id !== s.id) }); }}
              >
                {(section, _, change) => {
                  const isOpen = open.includes(section.id);
                  return (
                    <>
                      <TextButton aria-expanded={isOpen} className="-ml-2" onClick={() => setOpen(isOpen ? open.filter((id) => id !== section.id) : [...open, section.id])}>{isOpen ? "Close" : "Edit"}<span className="sr-only"> {sectionNames[section.type]}</span></TextButton>
                      {isOpen && <SectionFields section={section} onChange={change} {...choices} />}
                    </>
                  );
                }}
              </RowList>
              {page.sections.length < most.sections && (
                <div className="flex flex-wrap items-end gap-3"><div className="min-w-[200px]"><Pick label="New section" value={kind} options={kinds} onChange={setKind} /></div><Button look="quiet" onClick={add}>Add section</Button></div>
              )}
            </div>
          </Card>
          <Card title="Page details">
            <div className="grid gap-5">
              <BothField label="Name in the menu" required value={page.name} max={40} onChange={(name) => set({ name })} />
              {page.kind !== "home" && <Input label={`Address: /m/${handle}/`} value={page.slug} maxLength={60} autoCapitalize="none" spellCheck={false} onChange={(e) => set({ slug: e.target.value.toLowerCase() })} />}
              <Tick label="Show in the menu" on={page.inMenu} onChange={(inMenu) => set({ inMenu })} />
              <BothField label="Title for search engines (optional)" value={page.title} max={70} onChange={(title) => set({ title })} />
              <BothField label="Description for search engines (optional)" area value={page.description} max={200} onChange={(description) => set({ description })} />
              {page.kind !== "home" && <TextButton className="-ml-2 justify-self-start text-error" disabled={busy} onClick={remove}>Delete this page</TextButton>}
            </div>
          </Card>
          <form onSubmit={save} className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-[24px] border-2 border-line bg-page p-4">
            <Button type="submit" look="red" disabled={busy || !changed}>{busy ? "Saving…" : "Save draft"}</Button>
            <ButtonLink look="quiet" href={`/m/${handle}${page.slug && `/${page.slug}`}?draft=1`} target="_blank">Preview<span className="sr-only"> in a new tab</span></ButtonLink>
            <p role="status">{changed ? "Not saved yet. The preview shows the last saved draft." : "Saved. Visitors see it after you publish."}</p>
            <Problem>{problem}</Problem>
          </form>
        </div>
      </PhotoLibrary>
    </FrenchOn>
  );
}
