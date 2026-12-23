"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import type { siteWords } from "@/lib/platform/site/words";
import type { Lang } from "@/lib/types";

/** Sends a form on an agency's website without leaving the page. Problems show in place and nothing typed is lost. */
export function useSiteForm(action: string, words: (typeof siteWords)[Lang], lang: Lang, sent: "yes" | "no" | null) {
  const [done, setDone] = useState(sent === "yes");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(sent === "no" ? words.failed : "");
  const answer = useRef<HTMLDivElement>(null);
  useEffect(() => { if (done) answer.current?.focus(); }, [done]);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    try {
      const response = await fetch(action, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) });
      if (response.ok) return setDone(true);
      const { error } = (await response.json().catch(() => ({}))) as { error?: string };
      setProblem(response.status === 429 ? words.often : (lang === "en" && error) || words.failed);
    } catch {
      setProblem(words.offline);
    } finally {
      setBusy(false);
    }
  };
  return { done, setDone, busy, problem, answer, submit };
}
