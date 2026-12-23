"use client";

import { useState } from "react";
import { Card, Empty, Input, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { RowList } from "./row-list";

type Model = { id: string; name: string; status: string };

export function SiteModels({ handle, chosen, others }: { handle: string; chosen: Model[]; others: Model[] }) {
  const { send, busy, problem } = useSend();
  // The new order shows at once, until a fresh list arrives from the server.
  const [moved, setMoved] = useState<{ from: Model[]; rows: Model[] } | null>(null);
  const [search, setSearch] = useState("");
  const reorder = async (rows: Model[]) => {
    setMoved({ from: chosen, rows });
    if (!(await send("PUT", `${handle}/site/order`, { models: rows.map((r) => r.id) }))) setMoved(null);
  };
  const found = others.filter((m) => m.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <div className="grid gap-5">
      <Problem>{problem}</Problem>
      <Card title="On the website">
        <RowList
          busy={busy} rows={moved?.from === chosen ? moved.rows : chosen} keyOf={(m) => m.id} name={(m) => m.name} empty="Nobody yet. Choose models one by one below." removeWord="Take off"
          onChange={reorder}
          onRemove={(m) => { if (confirm(`Take ${m.name} off the website? They disappear for visitors straight away.`)) void send("DELETE", `${handle}/site/models/${m.id}`); }}
        >
          {(m) => m.status !== "active" && <p className="text-soft">Hidden from visitors, because this model is {m.status}.</p>}
        </RowList>
      </Card>
      <Card title="Not on the website">
        {others.length ? (
          <div className="grid gap-4">
            {others.length > 10 && <Input label="Find by name" type="search" value={search} onChange={(e) => setSearch(e.target.value)} />}
            <ul className="grid gap-x-8 sm:grid-cols-2">
              {found.slice(0, 100).map((m) => <li key={m.id} className="flex items-center justify-between gap-3 border-b border-line py-1"><span className="break-words">{m.name}</span><TextButton disabled={busy} onClick={() => send("PUT", `${handle}/site/models/${m.id}`, {})}>Show<span className="sr-only"> {m.name}</span></TextButton></li>)}
            </ul>
            {found.length > 100 && <p>Showing 100 of {found.length}. Search to find the rest.</p>}
            {!found.length && <p>Nobody matches that name.</p>}
          </div>
        ) : <Empty><p>Every active model is already chosen, or you haven’t added any models yet.</p></Empty>}
      </Card>
    </div>
  );
}
