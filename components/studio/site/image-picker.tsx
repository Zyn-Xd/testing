"use client";

import { createContext, type ReactNode, useContext, useRef, useState } from "react";
import type { SiteImage } from "@/lib/platform/site/types";
import { Button, TextButton } from "../ui";
import { PhotoUpload } from "./photo-upload";

type Library = { handle: string; images: SiteImage[]; add: (image: SiteImage) => void };
const LibraryContext = createContext<Library | null>(null);
export function PhotoLibrary({ handle, start, children }: { handle: string; start: SiteImage[]; children: ReactNode }) {
  const [images, setImages] = useState(start);
  return <LibraryContext value={{ handle, images, add: (image) => setImages((all) => [image, ...all]) }}>{children}</LibraryContext>;
}
function useLibrary() {
  const library = useContext(LibraryContext);
  if (!library) throw new Error("PhotoLibrary is missing.");
  return library;
}

export const Thumb = ({ handle, image, className = "h-32" }: { handle: string; image: SiteImage; className?: string }) => (
  <img src={`/m/${handle}/image/${image.id}-s`} alt={image.alt_en} width={image.width} height={image.height} loading="lazy" className={`${className} w-auto max-w-full rounded-[12px] bg-card object-cover`} />
);

/** The address of a photo in the library, or "" when there is none. */
export function usePhoto(id: string) {
  const { handle, images } = useLibrary();
  return images.some((image) => image.id === id) ? `/m/${handle}/image/${id}-s` : "";
}

/** Opens the photo library in a window, to choose one or upload another. */
export function ImagePicker({ label, value, onChange, clearable = true }: { label: string; value: string; onChange: (id: string) => void; clearable?: boolean }) {
  const { handle, images, add } = useLibrary();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const chosen = images.find((i) => i.id === value);
  const show = () => { setOpen(true); dialog.current?.showModal(); };
  const choose = (id: string) => { onChange(id); dialog.current?.close(); };
  return (
    <div className="grid justify-items-start gap-2">
      {chosen && <Thumb handle={handle} image={chosen} />}
      <div className="flex flex-wrap items-center gap-2">
        <Button look="quiet" small onClick={show}>{chosen ? `Change ${label}` : `Choose ${label}`}</Button>
        {chosen && clearable && <TextButton onClick={() => onChange("")}>Take out</TextButton>}
      </div>
      <dialog ref={dialog} onClose={() => setOpen(false)} aria-label={`Choose ${label}`} className="m-auto max-h-[88svh] w-[min(760px,94vw)] overflow-y-auto rounded-[28px] bg-page p-6 text-ink backdrop:bg-black/60">
        {open && (
          <div className="grid gap-6">
            <div className="flex items-center justify-between gap-4"><h2 className="text-3xl">Choose a photo</h2><TextButton onClick={() => dialog.current?.close()}>Close</TextButton></div>
            {images.length > 0 && (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
                {images.map((image) => <li key={image.id}><button type="button" aria-pressed={image.id === value} onClick={() => choose(image.id)} className="w-full rounded-[14px] border-3 border-transparent p-1 hover:border-line aria-pressed:border-ink"><Thumb handle={handle} image={image} className="aspect-4/5 h-auto w-full!" /></button></li>)}
              </ul>
            )}
            <section className="grid gap-4"><h3>Upload another</h3><PhotoUpload handle={handle} onDone={(image) => { add(image); choose(image.id); }} /></section>
          </div>
        )}
      </dialog>
    </div>
  );
}
