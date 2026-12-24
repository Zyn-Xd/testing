"use client";

import { useState } from "react";
import { Problem } from "@/components/studio/ui";
import { useSend } from "@/components/studio/use-send";

/** Things to tick off. Without a `path` the ticks only last while the page is open, as in the agency's preview. */
export function Checklist({ items, ticked, path }: { items: string[]; ticked: string[]; path?: string }) {
  const { send, problem } = useSend();
  const [on, setOn] = useState(ticked);
  const change = async (item: string, now: boolean) => {
    const flip = (add: boolean) => setOn((list) => (add ? [...list, item] : list.filter((one) => one !== item)));
    flip(now);
    if (path && !(await send("PUT", path, { item, on: now }, false))) flip(!now);
  };
  return (
    <div>
      <ul>
        {items.map((item) => <li key={item} data-keep><label className="flex min-h-11 items-start gap-3 py-2 wrap-anywhere"><input type="checkbox" checked={on.includes(item)} onChange={(event) => void change(item, event.target.checked)} className="mt-0.5 size-5 flex-none accent-ink" />{item}</label></li>)}
      </ul>
      <Problem>{problem}</Problem>
    </div>
  );
}
