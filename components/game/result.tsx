"use client";

import { useRef, useState } from "react";
import { EACH, judge, MOST_DRESS, MOST_WALK, starsOf, sum, totalOf, verdict } from "@/lib/game/judge";
import { type Look, writeLook } from "@/lib/game/look";
import { savePicture } from "@/lib/game/picture";
import { poseFor } from "@/lib/game/shape";
import type { Show } from "@/lib/game/shows";
import { countOf, type Score, walkPoints } from "@/lib/game/walk";
import { Button, TextButton } from "../studio/ui";
import { Figure } from "./figure";
import { onSpot, Stage } from "./stage";

type Props = { show: Show | null; look: Look; score: Score | null; before: number | undefined; onKeep: () => void; onDress: () => void; onWalk: () => void; onShows: () => void };

/** What the client thought, with a reason for every mark. */
export function Result({ show, look, score, before, onKeep, onDress, onWalk, onShows }: Props) {
  const drawing = useRef<SVGSVGElement>(null);
  const [kept, setKept] = useState(false);
  const [said, setSaid] = useState("");
  const marks = show ? judge(look, show) : [];
  const dress = sum(marks);
  const walk = score && walkPoints(score);
  const total = totalOf(dress, walk);
  const picture = async () => {
    try { await savePicture(drawing.current!, show?.name ?? "My look"); setSaid("Your picture is in your downloads."); } catch { setSaid("Your browser couldn’t make the picture. Take a screenshot instead."); }
  };
  const share = async () => {
    const link = `${location.origin}/play?look=${encodeURIComponent(writeLook(look))}${show ? `&show=${show.id}` : ""}`;
    try { await navigator.clipboard.writeText(link); setSaid("Link copied. Whoever opens it starts with this look."); } catch { setSaid(`Copy this link: ${link}`); }
  };
  return (
    <div className="grid items-start gap-x-12 gap-y-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <svg ref={drawing} viewBox="0 0 600 800" role="img" aria-label="The look at the end of the catwalk" className="w-full rounded-[14px]">
        <Stage set={show?.set ?? "gallery"} prefix="end-set"><g transform={onSpot(1)}><Figure look={look} pose={poseFor("hip")} prefix="end-fig" /></g></Stage>
      </svg>
      <div>
        {show ? (
          <>
            <h1 tabIndex={-1} className="text-[clamp(34px,4.6vw,60px)] outline-none">{verdict(total)}</h1>
            <p className="mt-5 flex flex-wrap items-baseline gap-x-4"><b className="font-display text-7xl leading-none font-bold tabular-nums">{total}</b><span className="text-xl">out of 100</span><span aria-hidden className="text-2xl">{"★".repeat(starsOf(total))}{"☆".repeat(5 - starsOf(total))}</span></p>
            {before !== undefined && <p className="mt-2 text-soft">{total > before ? `Your best at this show was ${before}. This beats it.` : `Your best at this show is ${before}.`}</p>}
            <dl className="mt-6 border-t border-line">
              {marks.map((mark) => <div key={mark.name} className="grid grid-cols-[1fr_auto] gap-x-4 border-b border-line py-2.5"><dt className="font-semibold">{mark.name}</dt><dd className="row-span-2 self-center font-semibold tabular-nums">{`${mark.points}/${EACH}`}</dd><dd className="text-soft">{mark.why}</dd></div>)}
              <div className="grid grid-cols-[1fr_auto] gap-x-4 border-b border-line py-2.5"><dt className="font-semibold">The walk</dt><dd className="row-span-2 self-center font-semibold tabular-nums">{walk === null ? "Not marked" : `${walk}/${MOST_WALK}`}</dd><dd className="text-soft">{score ? `${countOf(score, "perfect")} perfect, ${countOf(score, "good")} good, ${countOf(score, "miss")} missed. Longest run: ${score.best}.` : `You watched this one, so the clothes count double: ${dress} of ${MOST_DRESS}.`}</dd></div>
            </dl>
          </>
        ) : (
          <><h1 tabIndex={-1} className="text-[clamp(34px,4.6vw,60px)] outline-none">That’s a look</h1><p className="mt-4 text-lg">{score ? `You hit ${countOf(score, "perfect") + countOf(score, "good")} of ${score.grades.length} beats.` : "Nobody was counting."}</p></>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button look="red" onClick={onShows}>Another show</Button>
          <Button look="quiet" onClick={onDress}>Change the outfit</Button>
          <Button look="quiet" onClick={onWalk}>Walk again</Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-2">
          <TextButton disabled={kept} onClick={() => { onKeep(); setKept(true); }}>{kept ? "In your lookbook" : "Keep in the lookbook"}</TextButton>
          <TextButton onClick={() => void picture()}>Save as a picture</TextButton>
          <TextButton onClick={() => void share()}>Copy a link to this look</TextButton>
        </div>
        <p role="status" className="mt-2 wrap-anywhere text-soft empty:hidden">{said}</p>
      </div>
    </div>
  );
}
