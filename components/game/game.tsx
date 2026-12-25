"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { judge, sum, totalOf } from "@/lib/game/judge";
import { firstLook, type Look, readLook, writeLook } from "@/lib/game/look";
import { emptySave, loadSaved, MOST_KEPT, type Saved, storeSaved } from "@/lib/game/saved";
import { type Show, showOf } from "@/lib/game/shows";
import { type Score, walkPoints } from "@/lib/game/walk";
import { Catwalk } from "./catwalk";
import { Dressing } from "./dressing";
import { Lookbook } from "./lookbook";
import { Result } from "./result";
import { ShowsList } from "./shows-list";

type Screen = { at: "shows" | "dress" | "walk" | "book" } | { at: "result"; score: Score | null; before: number | undefined };
/** On the poster before anyone has dressed the model themselves. */
const poster = readLook("4.4.0.1~jumper.red.stripes~wide-jeans.navy.plain~wool-coat.yellow.plain~ankle-boots.black.plain~bucket-bag.red.plain")!;

export function Game({ today }: { today: string }) {
  const [saved, setSaved] = useState<Saved>(emptySave);
  const [screen, setScreen] = useState<Screen>({ at: "shows" });
  const [show, setShow] = useState<Show | null>(null);
  const [look, setLook] = useState<Look>(firstLook);
  const frame = useRef<HTMLDivElement>(null);
  const opened = useRef(false);

  const save = useCallback((change: (now: Saved) => Saved) => setSaved((now) => { const next = change(now); storeSaved(next); return next; }), []);
  const go = useCallback((to: Screen) => {
    setScreen(to);
    // A new screen starts at its top, and tells a screen reader its name.
    requestAnimationFrame(() => { scrollTo({ top: 0, behavior: "instant" }); frame.current?.querySelector("h1")?.focus({ preventScroll: true }); });
  }, []);

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const kept = loadSaved();
    setSaved(kept);
    const asked = new URLSearchParams(location.search);
    const shared = readLook(asked.get("look"));
    setLook(shared ?? readLook(kept.last) ?? firstLook);
    if (shared) { setShow(showOf(asked.get("show") ?? "") ?? null); setScreen({ at: "dress" }); history.replaceState(null, "", "/play"); }
  }, []);

  const dressFor = (next: Show | null) => { setShow(next); go({ at: "dress" }); };
  const change = (next: Look) => { setLook(next); save((now) => ({ ...now, last: writeLook(next) })); };
  const keep = (total: number | null) => save((now) => ({ ...now, book: [{ id: crypto.randomUUID(), name: show?.name ?? `Look ${now.book.length + 1}`, look: writeLook(look), show: show?.id ?? null, total }, ...now.book].slice(0, MOST_KEPT) }));
  const marked = (score: Score | null) => (show ? totalOf(sum(judge(look, show)), score && walkPoints(score)) : null);
  const done = useCallback((score: Score | null) => {
    const total = show ? totalOf(sum(judge(look, show)), score && walkPoints(score)) : null;
    const before = show ? saved.best[show.id] : undefined;
    // Watching doesn't count towards the best, or nobody would need to walk.
    if (show && total !== null && score && total > (before ?? -1)) save((now) => ({ ...now, best: { ...now.best, [show.id]: total } }));
    go({ at: "result", score, before });
  }, [show, look, saved.best, save, go]);

  return (
    <div ref={frame}>
      {screen.at === "shows" && <ShowsList today={showOf(today)!} look={Object.keys(look.wears).length ? look : poster} best={saved.best} kept={saved.book.length} onShow={dressFor} onFree={() => dressFor(null)} onBook={() => go({ at: "book" })} />}
      {screen.at === "dress" && <Dressing show={show} look={look} onLook={change} onWalk={() => go({ at: "walk" })} onKeep={() => keep(null)} onLeave={() => go({ at: "shows" })} />}
      {screen.at === "walk" && <Catwalk show={show} look={look} pace={saved.pace} sound={saved.sound} onPace={(pace) => save((now) => ({ ...now, pace }))} onSound={(sound) => save((now) => ({ ...now, sound }))} onDone={done} onBack={() => go({ at: "dress" })} />}
      {screen.at === "result" && <Result show={show} look={look} score={screen.score} before={screen.before} onKeep={() => keep(screen.score ? marked(screen.score) : null)} onDress={() => go({ at: "dress" })} onWalk={() => go({ at: "walk" })} onShows={() => go({ at: "shows" })} />}
      {screen.at === "book" && <Lookbook book={saved.book} onOpen={(kept) => { const found = readLook(kept.look); if (found) change(found); dressFor(showOf(kept.show ?? "") ?? null); }} onDrop={(id) => save((now) => ({ ...now, book: now.book.filter((one) => one.id !== id) }))} onBack={() => go({ at: "shows" })} />}
    </div>
  );
}
