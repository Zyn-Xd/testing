import Link from "next/link";
import type { Missing } from "@/lib/platform/shoots/wrap-up";
import { Card } from "../ui";

/** What is left to settle once the last day has passed. */
export const WrapUp = ({ handle, missing }: { handle: string; missing: Missing[] }) => (
  <Card title="Wrapping up">
    {missing.length ? (
      <ul className="grid gap-1">
        {missing.map(({ key, text, link, path }) => <li key={key} className="flex flex-wrap items-center gap-x-3 border-t border-line py-1.5 first:border-0"><span className="wrap-anywhere">{text}</span>{link && <Link href={`/studio/${handle}/${path}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{link}</Link>}</li>)}
      </ul>
    ) : <p>Nothing is missing here.</p>}
  </Card>
);
