import type { Metadata } from "next";
import { OwnTalks } from "@/components/studio/talks/own-talks";
import { pageClient } from "@/lib/platform/client-area/visit";
import { partyOf } from "@/lib/platform/talks/own";

export const metadata: Metadata = { title: "Messages" };

export default async function Page({ params }: { params: Promise<{ client: string }> }) {
  return <OwnTalks party={partyOf(await pageClient((await params).client))} />;
}
