"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Problem, TextButton } from "../ui";
import { useSend } from "../use-send";

type Named = { id: string; name: string };

export function MergeButton({ org, keep, from }: { org: string; keep: Named; from: Named }) {
  const { send, busy, problem } = useSend();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const merge = async () => {
    if (await send("POST", `${org}/clients/${keep.id}/merge`, { from: from.id }, false)) router.push(`/studio/${org}/clients/${keep.id}`);
  };
  return (
    <div className="mt-6 grid gap-3">
      {asking ? (
        <div role="group" aria-label="Merge these clients?" className="flex flex-wrap items-center gap-3">
          <p className="w-full font-semibold">This can’t be undone. Merge {from.name} into {keep.name}?</p>
          <Button look="red" disabled={busy} onClick={merge}>Yes, merge them</Button>
          <TextButton autoFocus onClick={() => setAsking(false)}>Go back</TextButton>
        </div>
      ) : <Button look="red" className="justify-self-start" onClick={() => setAsking(true)}>Merge into {keep.name}</Button>}
      <Problem>{problem}</Problem>
    </div>
  );
}
