"use client";

import { usePathname } from "next/navigation";

const words = {
  en: { title: "This page didn’t load", why: "Try again in a moment.", again: "Try again" },
  fr: { title: "Cette page ne s’est pas chargée", why: "Réessayez dans un instant.", again: "Réessayer" },
};

/** For visitors to an agency's own website. It says nothing about the studio behind it. */
export default function Broken({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const lang = usePathname().split("/")[3] === "fr" ? "fr" : "en";
  const { title, why, again } = words[lang];
  return (
    <main lang={lang} className="gutter grid min-h-svh place-content-center justify-items-start gap-5" role="alert">
      <h1 className="text-[clamp(44px,8vw,96px)]">{title}</h1>
      <p className="text-xl">{why}</p>
      <button type="button" onClick={reset} className="min-h-12 rounded-full bg-ink px-6 font-semibold text-page">{again}</button>
    </main>
  );
}
