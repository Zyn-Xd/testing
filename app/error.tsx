"use client";

import { Button, ButtonLink } from "@/components/studio/ui";

/** Shown when a page breaks. What was typed elsewhere is safe, because every form saves on its own. */
export default function Broken({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="studio gutter grid min-h-svh place-content-center justify-items-start gap-5" role="alert">
      <h1 className="text-[clamp(40px,7vw,84px)]">Something went wrong</h1>
      <p className="text-lg text-soft">That’s our fault, not yours. Nothing you saved is lost. Try again, and if it keeps happening, come back in a few minutes.</p>
      <div className="flex flex-wrap gap-2.5"><Button look="red" onClick={reset}>Try again</Button><ButtonLink href="/studio" look="quiet">Go to the studio</ButtonLink></div>
    </main>
  );
}
