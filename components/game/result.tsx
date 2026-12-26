"use client";

import { useEffect, useState } from "react";
import { poseFor } from "@/lib/game/body/pose";
import { EACH, judge, MOST_DRESS, MOST_WALK, starsOf, sum, totalOf, verdict } from "@/lib/game/judge";
import { type Look, writeLook } from "@/lib/game/look";
import type { Show } from "@/lib/game/shows";
import type { Theatre } from "@/lib/game/stage/theatre";
import { views } from "@/lib/game/stage/views";
import { countOf, type Score, walkPoints } from "@/lib/game/walk";
import { Button, TextButton } from "../studio/ui";
import { Live } from "./live";

type Props = { show: Show | null; look: Look; score: Score | null; before: number | undefined; onKeep: (photo: string) => void; onDress: () => void; onWalk: () => void; onShows: () => void };

/** What the client thought, with a reason for every mark. */
export function Result({ show, look, score, before, onKeep, onDress, onWalk, onShows }: Props) {
  const [stage, setStage] = useState<Theatre | null>(null);
  useEffect(() => { if (!stage) return; stage.face(); stage.pose(poseFor("hip")); stage.look(views.all, true); }, [stage]);
  const [kept, setKept] = useState(false);
  const [said, setSaid] = useState("");
  const marks = show ? judge(look, show) : [];
  const dress = sum(marks);
  const walk = score && walkPoints(score);
  const total = totalOf(dress, walk);
  const picture = () => {
    const link = document.createElement("a");
    link.href = stage!.picture(1200, 1600, "image/jpeg", 0.92);
    link.download = `${(show?.name ?? "My look").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.jpg`;
    link.click();
    setSaid("Your picture is in your downloads.");
  };
  const share = async () => {
    const link = `${location.origin}/play?look=${encodeURIComponent(writeLook(look))}${show ? `&show=${show.id}` : ""}`;
    try { await navigator.clipboard.writeText(link); setSaid("Link copied. Whoever opens it starts with this look."); } catch { setSaid(`Copy this link: ${link}`); }
  };
  return (
    <div className="grid items-start gap-x-12 gap-y-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Live look={look} set={show?.set ?? "gallery"} label="The look at the end of the catwalk. Drag to turn them." onStage={setStage} onTurn={(by) => stage?.turn(by)} className="aspect-3/4 max-h-[84svh] w-full rounded-[14px]" />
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
          <TextButton disabled={kept} onClick={() => { onKeep(stage?.photo() ?? ""); setKept(true); }}>{kept ? "In your lookbook" : "Keep in the lookbook"}</TextButton>
          <TextButton disabled={!stage} onClick={picture}>Save as a picture</TextButton>
          <TextButton onClick={() => void share()}>Copy a link to this look</TextButton>
        </div>
        <p role="status" className="mt-2 wrap-anywhere text-soft empty:hidden">{said}</p>
      </div>
    </div>
  );
}
