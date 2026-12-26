import { type Show, shows } from "@/lib/game/shows";
import { starsOf } from "@/lib/game/judge";
import { Button } from "../studio/ui";

type Props = { today: Show; best: Record<string, number>; kept: number; onShow: (show: Show) => void; onFree: () => void; onBook: () => void };

/** The first screen: today's show, large, and all the others. */
export function ShowsList({ today, best, kept, onShow, onFree, onBook }: Props) {
  return (
    <>
      <section className="grid items-center gap-x-14 gap-y-8 md:grid-cols-[1.1fr_1fr]">
        <div className="md:order-last">
          <h1 tabIndex={-1} className="text-[clamp(44px,6.4vw,92px)] outline-none">Dress and walk</h1>
          <p className="mt-6 text-xl">Pick a show, dress the model for its client, then walk them to the beat. The client marks both.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button look="red" onClick={() => onShow(today)}>Start today’s show</Button>
            <Button look="quiet" onClick={onFree}>Just dress up</Button>
            {kept > 0 && <Button look="quiet" onClick={onBook}>{`Lookbook (${kept})`}</Button>}
          </div>
          <p className="mt-6 text-soft">{`Today: ${today.name}, for ${today.client[0].toLowerCase()}${today.client.slice(1)}.`}</p>
        </div>
        <img src="/play/thumb/poster.webp" width={900} height={1200} fetchPriority="high" alt="A model in a long red gown walking down a catwalk between two rows of people" className="mx-auto aspect-3/4 max-h-[78svh] w-full max-w-[560px] rounded-[14px] object-cover" />
      </section>
      <h2 className="mt-16 mb-6 text-4xl">All the shows</h2>
      <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {shows.map((show) => (
          <li key={show.id}>
            <button type="button" onClick={() => onShow(show)} className="group block w-full text-left">
              <span className="block overflow-hidden rounded-[10px]"><img src={`/play/thumb/show-${show.id}.webp`} width={720} height={480} loading="lazy" alt="" className="block h-auto w-full transition-transform duration-500 group-hover:scale-[1.04]" /></span>
              <span className="mt-3 flex items-baseline justify-between gap-3"><b className="font-display text-xl font-bold group-hover:underline">{show.name}</b>{best[show.id] !== undefined && <span className="flex-none font-semibold tabular-nums"><span aria-hidden>{"★".repeat(starsOf(best[show.id]))}{"☆".repeat(5 - starsOf(best[show.id]))} </span>{`Best ${best[show.id]}`}</span>}</span>
              <span className="mt-1 block text-soft">{show.ask}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
