"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

const films = [
  { file: "red", at: "50% 30%" },
  { file: "boots", at: "50% 20%" },
  { file: "wind", at: "55% 30%" },
  { file: "studio", at: "24% 50%" },
  { file: "coat", at: "50% 20%" },
];
const TURN = 4500;

/** Five short, silent films side by side. One is wide at a time: it takes turns, or follows the pointer. On phones they are swiped. */
export function Films() {
  const [wide, setWide] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [held, setHeld] = useState(false);
  const row = useRef<HTMLUListElement>(null);

  // Films start by themselves, except for people who asked for less movement or less data. They can still press play.
  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !connection?.saveData) setPlaying(true);
  }, []);

  // Only films on screen play, so the rest of the page stays light.
  useEffect(() => {
    const videos = [...(row.current?.querySelectorAll("video") ?? [])];
    if (!playing) return videos.forEach((video) => video.pause());
    const seen = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const video = target as HTMLVideoElement;
        video.muted = true;
        if (isIntersecting) video.play().catch(() => undefined);
        else video.pause();
      }
    }, { threshold: 0.15 });
    videos.forEach((video) => seen.observe(video));
    return () => seen.disconnect();
  }, [playing]);

  useEffect(() => {
    if (!playing || held) return;
    const timer = setInterval(() => setWide((now) => (now + 1) % films.length), TURN);
    return () => clearInterval(timer);
  }, [playing, held]);

  return (
    <figure className="films">
      <ul ref={row} aria-hidden onPointerLeave={() => setHeld(false)} className="flex h-[clamp(400px,70svh,760px)] gap-1.5 max-md:snap-x max-md:snap-mandatory max-md:overflow-x-auto max-md:px-5 max-md:scroll-px-5">
        {films.map(({ file, at }, i) => (
          <li key={file} onPointerEnter={(event) => { if (event.pointerType === "mouse") { setHeld(true); setWide(i); } }} className={cn("film relative overflow-hidden bg-card max-md:w-[74vw] max-md:flex-none max-md:snap-start max-md:rounded-[14px]", i === wide && "film-wide")}>
            <video src={`/film/${file}.mp4`} poster={`/film/${file}.webp`} muted loop playsInline preload="none" tabIndex={-1} style={{ objectPosition: at }} className="absolute inset-0 size-full object-cover" />
          </li>
        ))}
      </ul>
      <figcaption className="mx-auto flex w-full max-w-[1240px] justify-end px-5 pt-2 text-soft sm:px-8">
        <button type="button" onClick={() => setPlaying(!playing)} className="inline-flex min-h-11 items-center font-semibold text-ink underline underline-offset-4">{playing ? "Pause films" : "Play films"}</button>
      </figcaption>
    </figure>
  );
}
