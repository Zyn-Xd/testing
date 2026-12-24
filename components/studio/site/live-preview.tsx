"use client";

import { type SyntheticEvent, useEffect, useRef, useState } from "react";
import { call } from "../../admin/api";
import { Chip } from "../ui";

const widths = [["Phone", 375], ["Tablet", 768], ["Desktop", 1280]] as const;
/** Brings the preview into view on a phone, where it opens above the fields. */
export const showPreview = () => requestAnimationFrame(() => { if (!matchMedia("(min-width: 1280px)").matches) document.getElementById("site-preview")?.scrollIntoView({ block: "start" }); });

type Props = {
  handle: string;
  /** Where the preview opens, after /m/<handle>. */
  path: string;
  /** What it shows: a page’s id, or "look". */
  about: string;
  /** What is being edited, sent as it is after each pause. Keep the same object while nothing changed. */
  value: object;
  body: (value: never) => object;
  /** A section to bring into view. */
  at?: string;
  /** Called with a section’s id when someone presses it. */
  onPick?: (section: string) => void;
};

/**
 * The page as visitors would see it, with changes that aren’t saved yet. It is drawn by the site itself, then shown in a frame where nothing can run or be sent.
 * A new picture is made ready behind the old one, so it never flashes.
 */
export function LivePreview({ handle, path, about, value, body, at, onPick }: Props) {
  const [width, setWidth] = useState<number>(375);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [frames, setFrames] = useState<{ key: number; html: string }[]>([]);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef<HTMLIFrameElement | null>(null);
  const latest = useRef(0);
  const make = useRef(body);
  const pick = useRef(onPick);
  useEffect(() => { make.current = body; pick.current = onPick; });

  useEffect(() => {
    const mine = ++latest.current;
    const timer = setTimeout(async () => {
      setBusy(true);
      try {
        await call("PUT", `studio/${handle}/site/preview`, make.current(value as never));
        const answer = await fetch(`/m/${handle}${path && `/${path}`}?draft=1&edit=${encodeURIComponent(about)}`);
        if (!answer.ok) throw new Error("The preview didn’t load. Try again in a moment.");
        // The frame wouldn’t run these anyway.
        const html = (await answer.text()).replace(/<script\b[\s\S]*?<\/script>/gi, "");
        if (mine !== latest.current) return;
        setFrames((all) => [...all.slice(-1), { key: mine, html }]);
        setProblem("");
      } catch (error) {
        if (mine === latest.current) setProblem(error instanceof Error ? error.message : "The preview didn’t load.");
      } finally {
        if (mine === latest.current) setBusy(false);
      }
    }, mine === 1 ? 0 : 600);
    return () => clearTimeout(timer);
  }, [handle, path, about, value]);

  useEffect(() => {
    if (!box.current) return;
    const measured = new ResizeObserver(([entry]) => setRoom({ width: entry.contentRect.width, height: entry.contentRect.height }));
    measured.observe(box.current);
    return () => measured.disconnect();
  }, []);
  useEffect(() => {
    if (at) shown.current?.contentDocument?.querySelector(`[data-section="${CSS.escape(at)}"]`)?.firstElementChild?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [at]);

  const ready = (key: number) => (event: SyntheticEvent<HTMLIFrameElement>) => {
    const frame = event.currentTarget;
    const page = frame.contentDocument;
    if (!page) return;
    frame.contentWindow?.scrollTo({ top: shown.current?.contentWindow?.scrollY ?? 0, behavior: "instant" });
    page.addEventListener("submit", (e) => e.preventDefault());
    page.addEventListener("click", (e) => {
      const target = e.target as Element | null;
      if (target?.closest?.("a, button")) e.preventDefault();
      const section = target?.closest?.("[data-section]")?.getAttribute("data-section");
      if (section) pick.current?.(section);
    });
    shown.current = frame;
    setFrames((all) => all.filter((one) => one.key >= key));
  };
  const scale = room.width ? Math.min(1, room.width / width) : 1;
  return (
    <section id="site-preview" aria-label="Preview" className="grid scroll-mt-20 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Width of the preview" className="flex">{widths.map(([name, size]) => <Chip key={size} on={width === size} onClick={() => setWidth(size)}>{name}</Chip>)}</div>
        <p role="status" className="text-sm text-soft">{busy ? "Updating…" : problem ? "" : "Up to date"}</p>
      </div>
      <div ref={box} className="relative h-[min(760px,calc(100svh-110px))] min-h-[420px] overflow-hidden rounded-[10px] border border-line bg-card">
        {frames.map(({ key, html }, i) => (
          <iframe
            key={key} title={i === 0 ? "The page as visitors would see it" : "The next version of the page"} srcDoc={html} sandbox="allow-same-origin" onLoad={ready(key)} aria-hidden={i > 0}
            className="absolute top-0 left-1/2 origin-top border-0 bg-white" style={{ width, height: room.height / scale, transform: `translateX(-50%) scale(${scale})`, opacity: i === 0 ? 1 : 0 }}
          />
        ))}
      </div>
      {problem && <p role="alert" className="text-soft">{`The preview is waiting: ${problem}`}</p>}
    </section>
  );
}
