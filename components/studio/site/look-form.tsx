"use client";

import { type FormEvent, useEffect, useState } from "react";
import { type Colours, colourSets, contrast, isColour, lettering, oneSide, styles, themeColours, unreadable } from "@/lib/platform/site/theme";
import type { SiteSettings, Theme } from "@/lib/platform/site/types";
import { Button, Card, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { useUnsaved } from "../use-unsaved";
import { BothField, FrenchOn, Pick, Tick } from "./fields";
import { ImagePicker } from "./image-picker";
import { LivePreview, showPreview } from "./live-preview";

const headingStyle = ({ type }: Theme) => ({ fontFamily: lettering[type].family, fontWeight: lettering[type].weight, lineHeight: lettering[type].line, letterSpacing: lettering[type].space, ...(lettering[type].caps && { textTransform: "uppercase" as const }) });
const asSettings = (settings: SiteSettings) => ({ settings });

/** One whole look, drawn as a small page. Pressing it sets every choice below. */
function StyleTile({ name, theme, on, onPick }: { name: string; theme: Theme; on: boolean; onPick: () => void }) {
  const { light: c } = themeColours(theme);
  const round = theme.corners === "round";
  return (
    <button type="button" aria-pressed={on} onClick={onPick} className="group grid gap-2 text-left font-semibold">
      <span className="grid h-36 content-between overflow-hidden border border-line p-4 outline-ink group-hover:border-soft group-aria-pressed:outline-3 group-aria-pressed:outline-offset-2" style={{ background: c.page, color: c.ink, borderRadius: round ? 14 : 0 }}>
        <span aria-hidden className="text-[clamp(20px,1.6vw,24px)] whitespace-nowrap" style={headingStyle(theme)}>{name}</span>
        <span aria-hidden className="flex gap-1.5"><span className="h-5 w-14" style={{ background: c.accent, borderRadius: round ? 99 : 0 }} /><span className="h-5 grow" style={{ background: c.card, borderRadius: round ? 99 : 0 }} /></span>
      </span>
      <span>{name}{on && <span className="font-normal text-soft"> (chosen)</span>}</span>
    </button>
  );
}
/** The colours, lettering and shapes a style sets. How the page is laid out stays as it was. */
const dress = ({ spacing, header, footer }: Theme, style: Theme): Theme => ({ ...style, ...(spacing && { spacing }), ...(header && { header }), ...(footer && { footer }) });
const same = (a: Theme, b: Theme) => !a.own && !a.buttons && (Object.keys(b) as (keyof Theme)[]).every((key) => a[key] === b[key]);

/** A small piece of the site in its real colours. */
function Sample({ colours: c, theme, name }: { colours: Colours; theme: Theme; name: string }) {
  const lowest = Math.min(contrast(c.ink, c.page), contrast(c.soft, c.page), contrast(c.soft, c.card), contrast(c.onAccent, c.accent));
  const round = theme.corners === "round";
  return (
    <figure>
      <div className="grid gap-3 border-2 border-line p-5" style={{ background: c.page, color: c.ink, borderRadius: round ? 20 : 0 }}>
        <p className="text-5xl" style={headingStyle(theme)}>Heading</p>
        <p style={{ color: c.soft }}>Quieter words</p>
        <p className="justify-self-start px-5 py-2.5 font-semibold" style={{ background: c.accent, color: c.onAccent, borderRadius: { square: 0, soft: 10, round: 999 }[theme.buttons ?? theme.corners] }}>Button</p>
      </div>
      <figcaption className="mt-2 text-soft">{name}. Lowest contrast for words: {lowest.toFixed(1)} to 1 (4.5 is needed).</figcaption>
    </figure>
  );
}

export function LookForm({ handle, start, revision: first }: { handle: string; start: SiteSettings; revision: number }) {
  const [settings, setSettings] = useState(start);
  const [revision, setRevision] = useState(first);
  const [saved, setSaved] = useState(false);
  const [changed, setChanged] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const unsaved = useUnsaved();
  useEffect(() => {
    if (changed) unsaved.touch();
    else unsaved.clear();
  }, [changed, unsaved]);
  useEffect(() => { if (matchMedia("(min-width: 1280px)").matches) setPreviewing(true); }, []);
  const { send, busy, problem } = useSend();
  const set = (part: Partial<SiteSettings>) => { setSettings((now) => ({ ...now, ...part })); setSaved(false); setChanged(true); };
  const { theme } = settings;
  const look = (part: Partial<Theme>) => set({ theme: { ...theme, ...part } });
  const wrong = theme.own && [theme.own.page, theme.own.ink].every(isColour) ? unreadable(theme.own) : "";
  const side = oneSide(theme);
  const colours = themeColours({ ...theme, accent: isColour(theme.accent) ? theme.accent : "" });
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const answer = await send<{ revision: number }>("PUT", `${handle}/site`, { revision, settings });
    if (answer) { setRevision(answer.revision); setSaved(true); setSettings((now) => { if (now === settings) setChanged(false); return now; }); }
  };
  return (
    <FrenchOn value={settings.french}>
      <div className={previewing ? "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}>
      <div>
      {/* Outside the form, because choosing a picture can open another form. */}
      <Card title="Logo" className="mb-5">
        <p className="mb-4 text-soft">Shown at the top of every page instead of the site’s name. See-through parts turn white, so it can be read on dark pages too. Press Save draft below to keep it.</p>
        <ImagePicker label="logo" value={settings.logo ?? ""} onChange={(logo) => set({ logo })} />
      </Card>
      <form onSubmit={submit} className="grid gap-5">
        <Card title="Styles">
          <p className="mb-4 text-soft">Pick one to start from. Your words and photos stay as they are.</p>
          <div role="group" aria-label="Styles" className="grid grid-cols-[repeat(auto-fill,minmax(118px,1fr))] gap-4">{styles.map((s) => <StyleTile key={s.name} {...s} on={same(theme, s.theme)} onPick={() => set({ theme: dress(theme, s.theme) })} />)}</div>
        </Card>
        <Card title="Colours and lettering">
          <div className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Pick label="Colours" value={theme.colours} options={Object.entries(colourSets).map(([key, { name }]) => [key, name] as const)} onChange={(value) => look({ colours: value })} />
              <Pick label="Lettering" value={theme.type} options={Object.entries(lettering).map(([key, { name }]) => [key as Theme["type"], name] as const)} onChange={(type) => look({ type })} />
              <Pick label="Heading size" value={theme.size} options={[["large", "Very large"], ["calm", "Calmer"]]} onChange={(size) => look({ size })} />
              <Pick label="Corners" value={theme.corners} options={[["square", "Square"], ["round", "Round"]]} onChange={(corners) => look({ corners })} />
            </div>
            <Tick label="Use my own page and word colours" on={Boolean(theme.own)} onChange={(on) => look({ own: on ? { page: colours.light.page, ink: colours.light.ink } : undefined })} />
            {theme.own && (
              <div className="grid gap-3">
                <div className="grid max-w-[420px] grid-cols-2 gap-4"><Input label="Page" type="color" value={theme.own.page} onChange={(e) => look({ own: { ...theme.own!, page: e.target.value } })} /><Input label="Words" type="color" value={theme.own.ink} onChange={(e) => look({ own: { ...theme.own!, ink: e.target.value } })} /></div>
                {wrong ? <p role="alert" className="font-semibold text-error">{wrong}</p> : <p className="text-soft">The tint and the quieter words are made from these two.</p>}
              </div>
            )}
            {!theme.own && !colourSets[theme.colours]?.alwaysDark && <Pick label="Light or dark" value={theme.mode ?? "auto"} options={[["auto", "Each visitor’s own setting"], ["light", "Always light"], ["dark", "Always dark"]]} onChange={(mode) => look({ mode })} />}
            <Tick label="Use my own colour for buttons and strong sections" on={Boolean(theme.accent)} onChange={(on) => look({ accent: on ? colours.light.accent : "" })} />
            {theme.accent && <Input label="My colour" type="color" value={theme.accent} onChange={(e) => look({ accent: e.target.value })} className="max-w-[200px]" />}
            {theme.accent && <p className="text-soft">If it’s too close to the page colour, it is made a little darker or lighter so buttons can be seen.</p>}
            <div className="grid gap-4 sm:grid-cols-2">{side !== "dark" && <Sample colours={colours.light} theme={theme} name={theme.own ? "Your colours" : "Light"} />}{side !== "light" && !theme.own && <Sample colours={colours.dark} theme={theme} name="Dark" />}</div>
            <p className="text-soft">{theme.own ? "Every visitor sees these colours." : side ? `Every visitor sees the ${side} version.` : "Visitors get light or dark from their own device’s setting."}</p>
          </div>
        </Card>
        <Card title="Layout and shapes">
          <div className="grid gap-4 sm:grid-cols-2">
            <Pick label="Top of the page" value={theme.header ?? "line"} options={[["line", "Name left, menu right"], ["centre", "Name in the centre, menu below"], ["quiet", "Name, and the menu behind one word"]]} onChange={(header) => look({ header })} />
            <Pick label="Foot of the page" value={theme.footer ?? "line"} options={[["line", "One quiet row"], ["centre", "In the centre"], ["large", "Your name very large"]]} onChange={(footer) => look({ footer })} />
            <Pick label="Buttons" value={theme.buttons ?? theme.corners} options={[["square", "Square"], ["soft", "Slightly round"], ["round", "Fully round"]]} onChange={(buttons) => look({ buttons })} />
            <Pick label="Space between sections" value={theme.spacing ?? "normal"} options={[["close", "Closer"], ["normal", "Normal"], ["airy", "Airy"]]} onChange={(spacing) => look({ spacing })} />
          </div>
        </Card>
        <Card title="Public details">
          <div className="grid gap-5">
            <p>Everything here is shown to visitors. Leave a box empty to leave it out.</p>
            <Input label="Site name" value={settings.name} maxLength={80} required onChange={(e) => set({ name: e.target.value })} />
            <Tick label="The site is also in French" on={settings.french} onChange={(french) => set({ french })} />
            <Input label="Public email" type="email" value={settings.email} maxLength={200} onChange={(e) => set({ email: e.target.value })} />
            <Input label="Public phone number" type="tel" value={settings.phone} maxLength={30} onChange={(e) => set({ phone: e.target.value })} />
            <BothField label="City or address" value={settings.place} max={120} onChange={(place) => set({ place })} />
            <Input label="Instagram name" value={settings.instagram} maxLength={31} autoCapitalize="none" spellCheck={false} onChange={(e) => set({ instagram: e.target.value })} />
          </div>
        </Card>
        <Problem>{problem}</Problem>
        <div className="sticky bottom-3 z-10 flex flex-wrap items-center gap-3 rounded-[24px] border-2 border-line bg-page p-3"><Button type="submit" look="red" disabled={busy || Boolean(wrong)}>Save draft</Button><Button look="quiet" aria-pressed={previewing} onClick={() => { setPreviewing(!previewing); if (!previewing) showPreview(); }}>{previewing ? "Hide preview" : "Show preview"}</Button><p role="status">{saved ? "Saved. Visitors see it after you publish." : changed && "Not saved yet."}</p></div>
      </form>
      </div>
      {previewing && <div className="max-xl:order-first xl:sticky xl:top-4"><LivePreview handle={handle} path="" about="look" value={settings} body={asSettings} /></div>}
      </div>
    </FrenchOn>
  );
}
