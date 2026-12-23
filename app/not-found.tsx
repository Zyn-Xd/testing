import type { Metadata } from "next";
import { Fonts, studioFonts } from "@/components/fonts";
import { ButtonLink } from "@/components/studio/ui";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="studio gutter grid min-h-svh place-content-center justify-items-start gap-5">
      <Fonts files={studioFonts} />
      <h1 className="text-[clamp(40px,7vw,84px)]">This page isn’t here</h1>
      <p className="text-lg text-soft">It may have been moved or deleted, or the address has a slip in it.</p>
      <div className="flex flex-wrap gap-2.5"><ButtonLink href="/studio" look="red">Go to the studio</ButtonLink><ButtonLink href="/" look="quiet">Front page</ButtonLink></div>
    </main>
  );
}
