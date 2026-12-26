"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Look } from "@/lib/game/look";
import type { SetName } from "@/lib/game/shows";
import type { Theatre } from "@/lib/game/stage/theatre";
import { Button } from "../studio/ui";

/** The 3D part is large, so it's only fetched once someone starts dressing. Null when this browser can't draw in 3D. */
let fetched: Promise<Theatre | null> | undefined;
const getStage = () => (fetched ??= import("@/lib/game/stage/theatre").then(({ theatre }) => theatre()).catch((error) => { fetched = undefined; throw error; }));

type Props = { look: Look; set: SetName; label: string; className: string; onStage: (stage: Theatre | null) => void; onTurn?: (by: number) => void; children?: ReactNode };
/** The model on the stage. `onStage` hands over the controls once they're dressed and in view. */
export function Live({ look, set, label, className, onStage, onTurn, children }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const from = useRef<number | null>(null);
  const tell = useRef(onStage);
  tell.current = onStage;
  const [stage, setStage] = useState<Theatre | null>(null);
  const [state, setState] = useState<"loading" | "changing" | "ready" | "none" | "failed">("loading");
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let [gone, stop] = [false, () => {}];
    getStage().then((found) => {
      if (gone) return;
      if (!found) { setState("none"); return tell.current(null); }
      stop = found.show(host.current!);
      setStage(found);
    }, () => { if (!gone) setState("failed"); });
    return () => { gone = true; stop(); };
  }, [tries]);
  useEffect(() => stage?.place(set), [stage, set]);
  useEffect(() => {
    if (!stage) return;
    let gone = false;
    // Most changes are quicker than this, and a note that flickers is worse than none.
    const slow = setTimeout(() => setState((now) => (now === "ready" ? "changing" : now)), 350);
    stage.dress(look).then(() => { if (gone) return; clearTimeout(slow); setState("ready"); tell.current(stage); }, () => { if (!gone) { clearTimeout(slow); setState("failed"); } });
    return () => { gone = true; clearTimeout(slow); };
  }, [stage, look, tries]);

  const turning = onTurn && {
    onPointerDown: (event: React.PointerEvent) => { from.current = event.clientX; event.currentTarget.setPointerCapture(event.pointerId); },
    onPointerMove: (event: React.PointerEvent) => { if (from.current === null) return; onTurn((event.clientX - from.current) * 0.011); from.current = event.clientX; },
    onPointerUp: () => { from.current = null; }, onPointerCancel: () => { from.current = null; },
  };
  const said = { loading: "Getting the model ready…", changing: "Fetching that…", ready: "", none: "This browser can’t draw in 3D. Turn on graphics acceleration in its settings, or try another browser.", failed: "Some of the clothes didn’t load. Check your connection and try again." }[state];
  return (
    <div className={`relative overflow-hidden bg-[#15171b] text-white ${className}`}>
      <div ref={host} role="img" aria-label={label} {...turning} className={`absolute inset-0 transition-opacity duration-500 ${onTurn ? "cursor-grab touch-pan-y active:cursor-grabbing" : ""} ${state === "loading" || state === "none" ? "opacity-0" : ""}`} />
      {children}
      <div role="status" className={state === "changing" ? "pointer-events-none absolute top-3 left-3 rounded-full bg-black/60 px-3 py-1 text-sm" : said ? "absolute inset-0 grid place-content-center justify-items-center gap-4 bg-black/50 px-8 text-center" : ""}>
        {said && <p>{said}</p>}
        {state === "failed" && <Button look="red" onClick={() => { setState("loading"); setTries(tries + 1); }}>Try again</Button>}
      </div>
    </div>
  );
}
