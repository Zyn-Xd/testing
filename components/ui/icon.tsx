import { cn } from "@/lib/cn";

// Uicons by Flaticon. Only the icons listed here are in the font files.
const glyphs = {
  camera: "\uf348", mail: "\uf5de", copy: "\uf4dd", bag: "\ufbf7", megaphone: "\uf917", news: "\uf9a5", walk: "\ufed9", pin: "\uf8fd",
  calendar: "\uf339", check: "\uf3c8", right: "\uf19b", left: "\uf197", up: "\uf1b9", question: "\uf81e", send: "\uf9f7", heart: "\uf7a0", clock: "\uf45a", cross: "\uf4f7",
  instagram: "\uf16e",
};
export type IconName = keyof typeof glyphs;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-block flex-none text-[1.15em] leading-none font-normal", name === "instagram" ? "font-brands" : "font-icons", className)}>
      {glyphs[name]}
    </span>
  );
}
