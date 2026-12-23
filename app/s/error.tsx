"use client";

import { Button } from "@/components/studio/ui";

/** For people who were sent a private link. They have no account, so it doesn't point them at the studio. */
export default function Broken({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-svh max-w-[620px] place-content-center justify-items-start gap-4 px-[max(4vw,18px)]" role="alert">
      <h1 className="text-5xl">This page didn’t load</h1>
      <p>Your link is still fine, and answers you sent before are saved. Try again, and if it keeps happening, tell whoever sent it to you.</p>
      <Button look="red" onClick={reset}>Try again</Button>
    </main>
  );
}
