import type { Metadata } from "next";
import { OwnTalkPage } from "@/components/studio/talks/own-talks";
import { pageClient } from "@/lib/platform/client-area/visit";
import { partyOf } from "@/lib/platform/talks/own";

export const metadata: Metadata = { title: "Message" };

export default async function Page({ params }: { params: Promise<{ client: string; id: string }> }) {
  const { client, id } = await params;
  return <OwnTalkPage party={partyOf(await pageClient(client))} id={id} />;
}
