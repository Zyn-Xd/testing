import type { Kept } from "@/lib/game/saved";
import { showOf } from "@/lib/game/shows";
import { Button, TextButton } from "../studio/ui";

/** The looks someone kept, newest first. */
export function Lookbook({ book, onOpen, onDrop, onBack }: { book: Kept[]; onOpen: (kept: Kept) => void; onDrop: (id: string) => void; onBack: () => void }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4"><h1 tabIndex={-1} className="text-[clamp(38px,5vw,64px)] outline-none">Lookbook</h1><Button look="quiet" onClick={onBack}>All shows</Button></div>
      <p className="mt-3 mb-8 text-soft">Kept in this browser only. Clearing its data clears these too.</p>
      {book.length ? (
        <ul className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {book.map((kept) => (
              <li key={kept.id}>
                <button type="button" onClick={() => onOpen(kept)} className="group block w-full text-left"><Photo of={kept} /><b className="mt-2 block font-semibold group-hover:underline">{kept.name}</b></button>
                <span className="block text-soft">{kept.total === null ? (kept.show ? showOf(kept.show)?.client : "Just dressed up") : `${kept.total} out of 100`}</span>
                <TextButton className="-ml-2" aria-label={`Take out ${kept.name}`} onClick={() => { if (confirm(`Take “${kept.name}” out of the lookbook?`)) onDrop(kept.id); }}>Take out</TextButton>
              </li>
          ))}
        </ul>
      ) : <p className="rounded-[14px] bg-card px-6 py-12 text-soft">Nothing here yet. Keep a look after dressing or after a show.</p>}
    </>
  );
}

/** Kept without 3D, a look has no photo, so its name stands in. */
const Photo = ({ of: { photo, name } }: { of: Kept }) => photo ? <img src={photo} alt="" width={210} height={280} className="block aspect-3/4 h-auto w-full rounded-[10px] object-cover transition-transform group-hover:-translate-y-1" /> : <span aria-hidden className="grid aspect-3/4 w-full place-items-center rounded-[10px] bg-card p-4 text-center font-display text-2xl font-bold">{name}</span>;
