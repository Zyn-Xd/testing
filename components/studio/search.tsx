"use client";

import { useRouter } from "next/navigation";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import type { FoundGroup } from "@/lib/platform/search";
import { ApiError, call } from "../admin/api";

type Place = { name: string; path: string };
type Choice = { key: string; name: string; note: string; path: string; group: string };
const WAIT = 180;

const OPEN = "studio-search";

/** Opens the search. The menu shows one for phones and one for computers, but there is only one search. */
export const SearchButton = () => (
  <button type="button" onClick={() => dispatchEvent(new Event(OPEN))} className="mb-4 flex min-h-11 w-full items-center justify-between rounded-[10px] border border-line bg-field px-3 text-left text-soft hover:border-soft lg:min-h-9">
    Search<kbd className="font-sans text-sm max-lg:hidden">Ctrl K</kbd>
  </button>
);

/** Finds a page or a record from anywhere in the studio. Ctrl K, Cmd K or / opens it. */
export function StudioSearch({ handle, places }: { handle: string; places: Place[] }) {
  const router = useRouter();
  const box = useRef<HTMLDialogElement>(null);
  const [words, setWords] = useState("");
  const [groups, setGroups] = useState<FoundGroup[]>([]);
  const [state, setState] = useState<"idle" | "looking" | "done" | "failed">("idle");
  const [at, setAt] = useState(0);
  const listId = useId();

  useEffect(() => {
    const show = () => { if (!box.current?.open) box.current?.showModal(); };
    const open = (event: globalThis.KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest?.("input, textarea, select, [contenteditable]");
      if ((event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)) || (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey)) {
        event.preventDefault();
        show();
      }
    };
    addEventListener("keydown", open);
    addEventListener(OPEN, show);
    return () => { removeEventListener("keydown", open); removeEventListener(OPEN, show); };
  }, []);

  // Waits for a pause in typing, and ignores an answer that arrives after the words have changed.
  useEffect(() => {
    const q = words.trim();
    setAt(0);
    if (q.length < 2) {
      setGroups([]);
      setState("idle");
      return;
    }
    let old = false;
    setState("looking");
    const timer = setTimeout(async () => {
      try {
        const found = await call<{ groups: FoundGroup[] }>("GET", `studio/${handle}/search?${new URLSearchParams({ q })}`);
        if (!old) { setGroups(found.groups); setState("done"); }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) location.assign("/enter");
        if (!old) { setGroups([]); setState("failed"); }
      }
    }, WAIT);
    return () => { old = true; clearTimeout(timer); };
  }, [words, handle]);

  const q = words.trim().toLowerCase();
  const choices: Choice[] = [
    ...places.filter((place) => place.name.toLowerCase().includes(q)).map((place) => ({ key: `page:${place.path}`, name: place.name, note: "", path: place.path, group: "Go to" })),
    ...groups.flatMap((group) => group.items.map((item) => ({ ...item, key: item.path, group: group.name }))),
  ];
  const open = (choice: Choice | undefined) => {
    if (!choice) return;
    box.current?.close();
    router.push(`/studio/${handle}${choice.path && `/${choice.path}`}`);
  };
  const keys = (event: KeyboardEvent) => {
    const by = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (by && choices.length) {
      event.preventDefault();
      const next = (at + by + choices.length) % choices.length;
      setAt(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      event.preventDefault();
      open(choices[at]);
    }
  };

  return (
    <dialog ref={box} aria-label="Search the studio" onClose={() => setWords("")} onClick={(event) => { if (event.target === box.current) box.current.close(); }} className="mx-auto mt-[10svh] w-[min(620px,calc(100vw-24px))] max-w-none rounded-[14px] bg-page p-0 text-ink shadow-[0_20px_60px_#0006] backdrop:bg-[#0009]">
      <input
        type="search" value={words} onChange={(event) => setWords(event.target.value)} onKeyDown={keys} maxLength={80} autoFocus spellCheck={false} autoComplete="off"
        role="combobox" aria-expanded={choices.length > 0} aria-controls={listId} aria-activedescendant={choices[at] && `${listId}-${at}`} aria-label="Search models, bookings, clients and more" placeholder="Search models, bookings, clients and more"
        className="block w-full border-b border-line bg-page px-5 py-4 text-lg outline-none"
      />
      <ul id={listId} role="listbox" aria-label="Results" className="max-h-[56svh] overflow-y-auto p-2 empty:hidden">
        {choices.map((choice, i) => (
          <li key={choice.key} role="presentation">
            {choice.group !== choices[i - 1]?.group && <p role="presentation" className="px-3 pt-3 pb-1 text-sm text-soft">{choice.group}</p>}
            <div id={`${listId}-${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => open(choice)} className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-[10px] px-3 aria-selected:bg-ink aria-selected:text-page">
              <span className="truncate font-semibold">{choice.name}</span><span className="max-w-[50%] truncate text-sm opacity-70">{choice.note}</span>
            </div>
          </li>
        ))}
      </ul>
      <p role="status" className="px-5 py-3 text-sm text-soft empty:hidden">
        {state === "failed" ? "The search didn’t work. Check your connection and try again." : state === "looking" ? "Looking…" : state === "done" && !choices.length ? `Nothing matches “${words.trim()}”.` : ""}
      </p>
    </dialog>
  );
}
