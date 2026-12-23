import { cn } from "@/lib/cn";
import type { Shown } from "@/lib/platform/models/faces";

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words[words.length - 1] : ""].map((word) => [...word][0] ?? "").join("").toUpperCase();
};

/** A model's cover photo, or their initials. Their name is always written nearby, so this says nothing to a screen reader. */
export const Face = ({ name, src, className }: { name: string; src?: string | null; className?: string }) => {
  const box = cn("aspect-4/5 w-9 flex-none rounded-lg bg-line", className);
  return src
    ? <img src={src} alt="" loading="lazy" decoding="async" draggable={false} className={cn(box, "object-cover object-[50%_20%]")} />
    : <span aria-hidden className={cn(box, "grid place-items-center text-sm font-semibold text-soft")}>{initials(name)}</span>;
};

/** A few faces overlapping, for a booking with several people. Write the names out beside it. */
export const Faces = ({ people, most = 4 }: { people: Shown[]; most?: number }) => people.length > 0 && (
  <span aria-hidden className="flex flex-none items-center">
    {people.slice(0, most).map(({ id, name, src }, i) => <Face key={id} name={name} src={src} className={cn("ring-2 ring-field", i > 0 && "-ml-2")} />)}
    {people.length > most && <span className="ml-1.5 text-sm font-semibold text-soft">+{people.length - most}</span>}
  </span>
);
