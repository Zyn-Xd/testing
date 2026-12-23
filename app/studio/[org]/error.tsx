"use client";

import { Button, Card } from "@/components/studio/ui";

/** One broken page keeps the menu, so people can carry on elsewhere. */
export default function Broken({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card title="This page didn’t load">
      <p role="alert">Nothing you saved is lost. Try again, or use the menu to carry on somewhere else.</p>
      <Button look="red" className="mt-4" onClick={reset}>Try again</Button>
    </Card>
  );
}
