"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Steps<T> = { past: T[]; now: T; next: T[] };
const MOST = 100;
const PAUSE = 900;

/** Keeps earlier versions of something being edited, to go back and forward. Quick changes to the same thing, like typing, count as one step. */
export function useHistory<T>(start: T) {
  const [steps, setSteps] = useState<Steps<T>>({ past: [], now: start, next: [] });
  const last = useRef({ about: "", at: 0 });
  const change = useCallback((update: (now: T) => T, about = "") => {
    const at = Date.now();
    const same = about !== "" && last.current.about === about && at - last.current.at < PAUSE;
    last.current = { about, at };
    setSteps(({ past, now }) => ({ past: same && past.length ? past : [...past, now].slice(-MOST), now: update(now), next: [] }));
  }, []);
  const undo = useCallback(() => { last.current.about = ""; setSteps((s) => (s.past.length ? { past: s.past.slice(0, -1), now: s.past[s.past.length - 1], next: [s.now, ...s.next] } : s)); }, []);
  const redo = useCallback(() => { last.current.about = ""; setSteps((s) => (s.next.length ? { past: [...s.past, s.now], now: s.next[0], next: s.next.slice(1) } : s)); }, []);

  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (!(event.ctrlKey || event.metaKey) || event.altKey || (key !== "z" && key !== "y")) return;
      // In a box, the browser takes back what was typed there.
      if (event.target instanceof Element && event.target.closest("input:not([type=checkbox]), textarea, select, dialog")) return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) redo();
      else undo();
    };
    addEventListener("keydown", pressed);
    return () => removeEventListener("keydown", pressed);
  }, [undo, redo]);
  return { now: steps.now, change, undo, redo, canUndo: steps.past.length > 0, canRedo: steps.next.length > 0 };
}
