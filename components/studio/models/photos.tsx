"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { shrink } from "@/components/admin/shrink";
import { bookNames, books, MOST_PHOTOS, move } from "@/lib/platform/models/rules";
import type { Book, Photo } from "@/lib/platform/models/types";
import { Badge, Card, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";
import { AskButton } from "./ask-button";
import { photoSrc } from "./badges";

type Props = { handle: string; modelId: string; name: string; photos: Photo[]; coverId: string | null; canWrite: boolean };

export const PhotoBooks = ({ photos, ...rest }: Props) => (
  <Card title="Photos">
    <div className="grid gap-8">{books.map((book) => <PhotoBook key={book} book={book} photos={photos.filter((p) => p.book === book)} {...rest} />)}</div>
  </Card>
);

function PhotoBook({ book, handle, modelId, name, photos, coverId, canWrite }: Props & { book: Book }) {
  const { send, busy, problem, setProblem } = useSend();
  const router = useRouter();
  const [progress, setProgress] = useState("");
  // Shows a new order at once. Fresh photos from the server replace it.
  const [seen, setSeen] = useState(photos);
  const [shown, setShown] = useState(photos);
  if (seen !== photos) {
    setSeen(photos);
    setShown(photos);
  }
  // A moved photo's button can lose focus, which would strand someone using a keyboard.
  const focusNext = useRef<{ id: string; by: 1 | -1 }>(undefined);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!focusNext.current) return;
    const { id, by } = focusNext.current;
    focusNext.current = undefined;
    const find = (way: number) => list.current?.querySelector<HTMLButtonElement>(`[data-move="${id}:${way}"]:not(:disabled)`);
    (find(by) ?? find(-by))?.focus();
  }, [shown]);

  const path = `${handle}/models/${modelId}/photos`;
  const bookName = bookNames[book];
  const other: Book = book === "portfolio" ? "digitals" : "portfolio";

  const add = async (files: File[]) => {
    let done = 0;
    let failed = "";
    for (const file of files) {
      setProgress(`Saving photo ${done + 1} of ${files.length}.`);
      try {
        const form = new FormData();
        form.append("book", book);
        form.append("big", await shrink(file, 1400, 0.72));
        form.append("small", await shrink(file, 480, 0.7));
        if (!(await send("POST", path, form, false))) break;
        done++;
      } catch (error) {
        failed = `${file.name}: ${error instanceof Error ? error.message : "That photo couldn’t be read."}`;
        break;
      }
    }
    setProgress(done ? `${done} ${done === 1 ? "photo" : "photos"} added.` : "");
    if (failed) setProblem(failed);
    if (done) router.refresh();
  };
  const reorder = async (index: number, by: 1 | -1) => {
    if (busy) return;
    const next = move(shown, index, by);
    focusNext.current = { id: shown[index].id, by };
    setShown(next);
    setProgress(`Photo moved to place ${index + by + 1} of ${next.length}.`);
    if (await send("PUT", path, { book, ids: next.map((p) => p.id) })) return;
    setShown(photos);
    setProgress("");
  };

  return (
    <section aria-label={bookName}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3>{bookName} <span className="font-sans text-base font-normal tracking-normal text-soft">{shown.length} of {MOST_PHOTOS}</span></h3>
        {canWrite && <UploadButton label={`Add photos to ${bookName.toLowerCase()}`} disabled={busy || shown.length >= MOST_PHOTOS} onFiles={add} />}
      </div>
      <p role="status" className="text-soft empty:hidden">{progress}</p>
      <Problem>{problem}</Problem>
      {shown.length === 0 && <p>No {bookName.toLowerCase()} photos yet.{canWrite && " Add some with the button above."}</p>}
      <ul ref={list} className="mt-3 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(190px,1fr))]">
        {shown.map(({ id, onCard }, i) => {
          const what = `${bookName.toLowerCase()} photo ${i + 1}`;
          return (
            <li key={id} className="grid content-start gap-1">
              <a href={photoSrc(handle, modelId, id, "big")} target="_blank" rel="noreferrer" className="relative block">
                <img src={photoSrc(handle, modelId, id)} alt={`${name}, ${what}. Opens larger in a new tab.`} loading="lazy" className="aspect-4/5 w-full rounded-[20px] bg-line object-cover object-[50%_20%]" />
                {(coverId === id || onCard === 1) && <span className="absolute top-2.5 left-2.5"><Badge>{coverId === id ? "Cover" : "On comp card"}</Badge></span>}
              </a>
              {canWrite && (
                <div className="flex flex-wrap items-center">
                  <TextButton data-move={`${id}:-1`} aria-label={`Move ${what} earlier`} disabled={i === 0} onClick={() => void reorder(i, -1)}>Earlier</TextButton>
                  <TextButton data-move={`${id}:1`} aria-label={`Move ${what} later`} disabled={i === shown.length - 1} onClick={() => void reorder(i, 1)}>Later</TextButton>
                  {coverId !== id && <TextButton aria-label={`Use ${what} as the cover`} disabled={busy} onClick={() => void send("PUT", `${path}/${id}`, { cover: true })}>Use as cover</TextButton>}
                  {book === "portfolio" && coverId !== id && <TextButton aria-label={onCard ? `Take ${what} off the comp card` : `Put ${what} on the comp card`} disabled={busy} onClick={() => void send("PUT", `${path}/${id}`, { card: !onCard })}>{onCard ? "Take off card" : "Put on card"}</TextButton>}
                  <TextButton aria-label={`Move ${what} to ${other}`} disabled={busy} onClick={() => void send("PUT", `${path}/${id}`, { book: other })}>Move to {other}</TextButton>
                  <AskButton label={`Delete ${what}`} disabled={busy} question={`Delete ${what}? It can’t be brought back.`} yes="Delete" onYes={() => void send("DELETE", `${path}/${id}`)}>Delete</AskButton>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The file box covers the whole button, so it can be clicked, dropped on, or reached with Tab. */
const UploadButton = ({ label, disabled, onFiles }: { label: string; disabled: boolean; onFiles: (files: File[]) => void }) => (
  <span className="relative grid min-h-11 place-items-center rounded-full border-2 border-line px-5 font-semibold hover:border-ink has-disabled:opacity-40 has-focus-visible:outline-3 has-focus-visible:outline-offset-2">
    {label}
    <input
      type="file"
      accept="image/*"
      multiple
      disabled={disabled}
      aria-label={label}
      onChange={(event) => {
        const files = [...(event.target.files ?? [])];
        event.target.value = "";
        if (files.length) onFiles(files);
      }}
      className="absolute inset-0 size-full cursor-pointer opacity-0"
    />
  </span>
);
