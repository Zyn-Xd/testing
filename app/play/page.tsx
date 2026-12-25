import type { Metadata } from "next";
import { Fonts, studioFonts } from "@/components/fonts";
import { Game } from "@/components/game/game";
import "@/components/studio/studio.css";
import { todayInLondon } from "@/lib/format";
import { showOfDay } from "@/lib/game/shows";

export const dynamic = "force-dynamic"; // Today's show changes with the day.
const description = "Dress a model for a client’s show, then walk them down the catwalk to the beat. Free, and nothing to sign up for.";
export const metadata: Metadata = { title: "Dress and walk: a catwalk game", description, openGraph: { title: "Dress and walk", description } };

export default function Page() {
  return (
    <div className="studio min-h-svh">
      <Fonts files={studioFonts} />
      <header className="mx-auto flex w-full max-w-[1240px] items-center justify-between gap-4 px-5 py-4 sm:px-8"><a href="/" className="font-display text-xl leading-none font-extrabold">Agency Studio</a><a href="/play" className="inline-flex min-h-11 items-center font-semibold hover:underline">Dress and walk</a></header>
      <main className="mx-auto w-full max-w-[1240px] px-5 pt-4 pb-20 sm:px-8"><Game today={showOfDay(todayInLondon()).id} /></main>
    </div>
  );
}
