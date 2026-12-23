"use client";

import { useEffect, useRef } from "react";

const question = "Leave without saving? What you typed will be lost.";

/**
 * Asks before someone leaves a form they have typed in. Call `touch` when something changes and `clear` once it's saved, before going anywhere.
 * The browser asks by itself when a tab closes or a page loads. Links inside the studio don't load a page, so those are caught here.
 */
export function useUnsaved() {
  const typed = useRef(false);
  useEffect(() => {
    const leaving = (event: BeforeUnloadEvent) => { if (typed.current) event.preventDefault(); };
    const clicked = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!typed.current || !link?.href || link.target || link.hasAttribute("download") || event.button || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (confirm(question)) typed.current = false;
      else { event.preventDefault(); event.stopPropagation(); }
    };
    addEventListener("beforeunload", leaving);
    document.addEventListener("click", clicked, true);
    return () => {
      removeEventListener("beforeunload", leaving);
      document.removeEventListener("click", clicked, true);
    };
  }, []);
  return useRef({ touch: () => { typed.current = true; }, clear: () => { typed.current = false; } }).current;
}
