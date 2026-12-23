"use client";

import { type FormEvent, useState } from "react";
import { type Colours, colourSets, contrast, isColour, themeColours } from "@/lib/platform/site/theme";
import type { SiteSettings, Theme } from "@/lib/platform/site/types";
import { Button, Card, Input, Problem } from "../ui";
import { useSend } from "../use-send";
import { BothField, FrenchOn, Pick, Tick } from "./fields";

/** A small piece of the site in its real colours. */
function Sample({ colours: c, theme, name }: { colours: Colours; theme: Theme; name: string }) {
  const lowest = Math.min(contrast(c.ink, c.page), contrast(c.soft, c.page), contrast(c.soft, c.card), contrast(c.onAccent, c.accent));
  const round = theme.corners === "round";
  return (
    <figure>
      <div className="grid gap-3 border-2 border-line p-5" style={{ background: c.page, color: c.ink, borderRadius: round ? 20 : 0 }}>
        <p className={theme.type === "display" ? "font-display text-5xl leading-[.86] font-extrabold" : "text-4xl leading-none font-semibold tracking-tight"}>Heading</p>
        <p style={{ color: c.soft }}>Quieter words</p>
        <p className="justify-self-start px-5 py-2.5 font-semibold" style={{ background: c.accent, color: c.onAccent, borderRadius: round ? 999 : 0 }}>Button</p>
      </div>
      <figcaption className="mt-2 text-soft">{name}. Lowest contrast for words: {lowest.toFixed(1)} to 1 (4.5 is needed).</figcaption>
    </figure>
  );
}

export function LookForm({ handle, start, revision: first }: { handle: string; start: SiteSettings; revision: number }) {
  const [settings, setSettings] = useState(start);
  const [revision, setRevision] = useState(first);
  const [saved, setSaved] = useState(false);
  const { send, busy, problem } = useSend();
  const set = (part: Partial<SiteSettings>) => { setSettings((now) => ({ ...now, ...part })); setSaved(false); };
  const { theme } = settings;
  const look = (part: Partial<Theme>) => set({ theme: { ...theme, ...part } });
  const colours = themeColours({ ...theme, accent: isColour(theme.accent) ? theme.accent : "" });
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const answer = await send<{ revision: number }>("PUT", `${handle}/site`, { revision, settings });
    if (answer) { setRevision(answer.revision); setSaved(true); }
  };
  return (
    <FrenchOn value={settings.french}>
      <form onSubmit={submit} className="grid gap-5">
        <Card title="Look">
          <div className="grid gap-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Pick label="Colours" value={theme.colours} options={Object.entries(colourSets).map(([key, { name }]) => [key, name] as const)} onChange={(value) => look({ colours: value })} />
              <Pick label="Lettering" value={theme.type} options={[["display", "Tall and heavy headings"], ["plain", "Plain headings"]]} onChange={(type) => look({ type })} />
              <Pick label="Heading size" value={theme.size} options={[["large", "Very large"], ["calm", "Calmer"]]} onChange={(size) => look({ size })} />
              <Pick label="Corners" value={theme.corners} options={[["square", "Square"], ["round", "Round"]]} onChange={(corners) => look({ corners })} />
            </div>
            <Tick label="Use my own colour for buttons and strong sections" on={Boolean(theme.accent)} onChange={(on) => look({ accent: on ? colours.light.accent : "" })} />
            {theme.accent && <Input label="My colour" type="color" value={theme.accent} onChange={(e) => look({ accent: e.target.value })} className="max-w-[200px]" />}
            {theme.accent && <p className="text-soft">If it’s too close to the page colour, it is made a little darker or lighter so buttons can be seen.</p>}
            <div className="grid gap-4 sm:grid-cols-2"><Sample colours={colours.light} theme={theme} name="Light" /><Sample colours={colours.dark} theme={theme} name="Dark" /></div>
            <p className="text-soft">Visitors get light or dark from their own device’s setting.</p>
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
        <div className="flex flex-wrap items-center gap-4"><Button type="submit" look="red" disabled={busy}>Save draft</Button><p role="status">{saved && "Saved. Visitors see it after you publish."}</p></div>
      </form>
    </FrenchOn>
  );
}
