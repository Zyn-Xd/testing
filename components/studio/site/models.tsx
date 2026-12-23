"use client";

import { useState } from "react";
import type { ModelShows } from "@/lib/platform/site/types";
import { Card, Empty, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { RowList } from "./row-list";

type Model = { id: string; name: string; status: string };
type Shown = Model & { shows: ModelShows; page: number; board: string; minor: boolean; photos: number };
const choices: [ModelShows, string][] = [["name", "Name only"], ["photo", "Name and photo"], ["sizes", "Name, photo and measurements"]];

export function SiteModels({ handle, chosen, others }: { handle: string; chosen: Shown[]; others: Model[] }) {
  const { send, busy, problem } = useSend();
  // The new order shows at once, until a fresh list arrives from the server.
  const [moved, setMoved] = useState<{ from: Shown[]; rows: Shown[] } | null>(null);
  const [search, setSearch] = useState("");
  const reorder = async (rows: Shown[]) => {
    setMoved({ from: chosen, rows });
    if (!(await send("PUT", `${handle}/site/order`, { models: rows.map((r) => r.id) }))) setMoved(null);
  };
  const boards = [...new Set(chosen.map((m) => m.board).filter(Boolean))].sort();
  const setBoard = (m: Shown, board: string) => { if (board.trim() !== m.board) void send("PUT", `${handle}/site/models/${m.id}`, { shows: m.shows, page: m.page === 1, board }); };
  const save = (m: Shown, shows: ModelShows, page: boolean) => void send("PUT", `${handle}/site/models/${m.id}`, { shows, page: page && shows !== "name" });
  const found = others.filter((m) => m.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <div className="grid gap-5">
      <Problem>{problem}</Problem>
      <datalist id="site-boards">{boards.map((name) => <option key={name} value={name} />)}</datalist>
      <Card title="On the website">
        <p className="mb-4 text-soft">When models are on two or more boards, visitors can choose which one to look at.</p>
        <RowList
          busy={busy} rows={moved?.from === chosen ? moved.rows : chosen} keyOf={(m) => m.id} name={(m) => m.name} empty="Nobody yet. Choose models one by one below." removeWord="Take off"
          onChange={reorder}
          onRemove={(m) => { if (confirm(`Take ${m.name} off the website? They disappear for visitors straight away.`)) void send("DELETE", `${handle}/site/models/${m.id}`); }}
        >
          {(m) => {
            if (m.status !== "active") return <p className="text-soft">Hidden from visitors, because this model is {m.status}.</p>;
            const board = <Input key={m.board} label="Board (optional), such as Women, Men or New faces" list="site-boards" maxLength={40} defaultValue={m.board} disabled={busy} onBlur={(e) => setBoard(m, e.target.value)} className="max-w-[420px]" />;
            if (m.minor) return <div className="grid gap-2"><p className="text-soft">Under 18, so visitors only see their name.</p>{board}</div>;
            return (
              <div className="mt-1 grid gap-2">
                {board}
                <label className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  Visitors see<span className="sr-only"> of {m.name}</span>
                  <select value={m.shows} disabled={busy} onChange={(e) => save(m, e.target.value as ModelShows, m.page === 1)} className="min-h-11 rounded-[14px] border-2 border-line bg-page px-3 focus:border-ink focus:outline-none">
                    {choices.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                  </select>
                </label>
                {m.shows !== "name" && (
                  <label className="flex min-h-11 items-start gap-3 py-2">
                    <input type="checkbox" checked={m.page === 1} disabled={busy} onChange={(e) => save(m, m.shows, e.target.checked)} className="mt-0.5 size-5 flex-none accent-current" />
                    <span>
                      Give {m.name} their own page
                      <span className="block text-soft">{m.page === 1 ? "Visitors can see all their portfolio photos, including any you add later." : m.photos > 1 ? `Makes all ${m.photos} portfolio photos public, and any you add later.` : "Makes every portfolio photo public, including any you add later."}</span>
                    </span>
                  </label>
                )}
                {m.page === 1 && m.photos > 0 && <p><a href={`/m/${handle}/model/${m.id}?draft=1`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Preview the page<span className="sr-only"> of {m.name}, in a new tab</span></a></p>}
                {m.shows !== "name" && !m.photos && <p className="text-soft">No portfolio photo yet{m.page === 1 && ", so their page isn’t up"}. <a href={`/studio/${handle}/models/${m.id}`} className="font-semibold underline underline-offset-4">Add one</a></p>}
              </div>
            );
          }}
        </RowList>
      </Card>
      <Card title="Not on the website">
        <p className="mb-4 text-soft empty:hidden">{others.length > 0 && "Show puts their name and photo on the website. You can change that above."}</p>
        {others.length ? (
          <div className="grid gap-4">
            {others.length > 10 && <Input label="Find by name" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />}
            <ul className="grid gap-x-8 sm:grid-cols-2">
              {found.slice(0, 100).map((m) => <li key={m.id} className="flex items-center justify-between gap-3 border-b border-line py-1"><span className="break-words">{m.name}</span><TextButton disabled={busy} onClick={() => send("PUT", `${handle}/site/models/${m.id}`, { shows: "photo" })}>Show<span className="sr-only"> {m.name}</span></TextButton></li>)}
            </ul>
            {found.length > 100 && <p>Showing 100 of {found.length}. Search to find the rest.</p>}
            {!found.length && <p>Nobody matches that name.</p>}
          </div>
        ) : <Empty><p>Every active model is already chosen, or you haven’t added any models yet.</p></Empty>}
      </Card>
    </div>
  );
}
