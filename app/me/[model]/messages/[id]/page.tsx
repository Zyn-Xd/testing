import type { Metadata } from "next";
import { OwnTalkPage } from "@/components/studio/talks/own-talks";
import { pageModel } from "@/lib/platform/me/visit";
import { partyOf } from "@/lib/platform/talks/own";

export const metadata: Metadata = { title: "Message" };

export default async function Page({ params }: { params: Promise<{ model: string; id: string }> }) {
  const { model, id } = await params;
  return <OwnTalkPage party={partyOf(await pageModel(model))} id={id} />;
}
