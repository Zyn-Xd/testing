"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { pickText, translate, type Unit, type Values } from "@/lib/format";
import { photoUrl, photoWidths, slotByKey } from "@/lib/photos";
import type { Both, Lang, SiteData } from "@/lib/types";
import { Toast } from "./site/toast";
import { Viewer } from "./site/viewer";

function required<T>(value: T | null): T {
  if (value === null) throw new Error("This component needs <Providers> around it.");
  return value;
}

/* Language */
type LangTools = { lang: Lang; setLang: (lang: Lang) => void; t: (text: string, values?: Values) => string; say: (text: Both) => string };
const LangContext = createContext<LangTools | null>(null);
export const useLang = () => required(useContext(LangContext));

/* What the site shows */
type SiteTools = SiteData & {
  today: string;
  unit: Unit;
  setUnit: (unit: Unit) => void;
  photo: (key: string, sizes: string) => { src: string; srcSet: string; sizes: string };
  thumb: (key: string) => string;
  photoAlt: (key: string) => string;
};
const SiteContext = createContext<SiteTools | null>(null);
export const useSite = () => required(useContext(SiteContext));

/* Picked photos, kept in this browser until they are sent */
type Picks = { picks: string[]; toggle: (key: string) => void; clear: () => void; notice: string; clearNotice: () => void };
const PicksContext = createContext<Picks | null>(null);
export const usePicks = () => required(useContext(PicksContext));

function savePicks(picks: string[]) {
  try {
    localStorage.setItem("picks", JSON.stringify(picks));
  } catch {
    // Storage is off. Picks still work until the page closes.
  }
}

/* The full-screen photo viewer */
type ViewerTools = { shown: string | null; show: (key: string | null) => void };
const ViewerContext = createContext<ViewerTools | null>(null);
export const useViewer = () => required(useContext(ViewerContext));

export function Providers({ data, today, startLang, children }: { data: SiteData; today: string; startLang: Lang; children: ReactNode }) {
  const [lang, setLangState] = useState(startLang);
  const [unit, setUnit] = useState<Unit>("cm");
  const [picks, setPicks] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [shown, show] = useState<string | null>(null);

  const language = useMemo<LangTools>(
    () => ({
      lang,
      setLang(next) {
        setLangState(next);
        document.documentElement.lang = next;
        document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
      },
      t: (text, values) => translate(lang, text, values),
      say: (text) => pickText(lang, text),
    }),
    [lang],
  );

  const site = useMemo<SiteTools>(
    () => ({
      ...data,
      today,
      unit,
      setUnit,
      photo(key, sizes) {
        const width = photoWidths(key);
        const src = photoUrl(key, data.photos);
        return { src, srcSet: `${photoUrl(key, data.photos, "small")} ${width.small}w, ${src} ${width.big}w`, sizes };
      },
      thumb: (key) => photoUrl(key, data.photos, "small"),
      photoAlt: (key) => translate(lang, data.photos[key] == null ? "Sample photo: {title}" : "Photo: {title}", { title: translate(lang, slotByKey(key)?.title ?? "").toLowerCase() }),
    }),
    [data, today, unit, lang],
  );

  // A shared link such as /?lang=fr counts as choosing that language.
  useEffect(() => {
    if (new URLSearchParams(location.search).has("lang")) language.setLang(startLang);
    // Only when the page opens: later changes come from the language button.
  }, []);

  useEffect(() => {
    let mine: string[] = [];
    try {
      const saved: unknown = JSON.parse(localStorage.getItem("picks") ?? "[]");
      if (Array.isArray(saved)) mine = saved.filter((key) => typeof key === "string" && slotByKey(key));
    } catch {
      // Nothing saved, or storage is off. Picks still work until the page closes.
    }
    // A shared shortlist is added to the visitor's own picks, then leaves the address so a reload doesn't bring it back.
    const address = new URL(location.href);
    const shared = (address.searchParams.get("picks") ?? "").split(",").filter((key) => slotByKey(key));
    const all = [...new Set([...mine, ...shared])];
    setPicks(all);
    if (!address.searchParams.has("picks")) return;
    savePicks(all);
    address.searchParams.delete("picks");
    history.replaceState(history.state, "", address);
  }, []);

  const toggle = useCallback(
    (key: string) => {
      const next = picks.includes(key) ? picks.filter((p) => p !== key) : [...picks, key];
      setPicks(next);
      setNotice(next.length < picks.length ? "Photo removed" : next.length === 1 ? "1 photo picked" : "{n} photos picked");
      savePicks(next);
    },
    [picks],
  );
  const clear = useCallback(() => {
    setPicks([]);
    setNotice("");
    savePicks([]);
  }, []);
  const clearNotice = useCallback(() => setNotice(""), []);
  const picked = useMemo(() => ({ picks, toggle, clear, notice, clearNotice }), [picks, toggle, clear, notice, clearNotice]);
  const viewer = useMemo(() => ({ shown, show }), [shown]);

  return (
    <LangContext value={language}>
      <SiteContext value={site}>
        <PicksContext value={picked}>
          <ViewerContext value={viewer}>
            {children}
            <Toast />
            <Viewer />
          </ViewerContext>
        </PicksContext>
      </SiteContext>
    </LangContext>
  );
}
