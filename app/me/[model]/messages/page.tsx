import type { Metadata } from "next";
import { OwnTalks } from "@/components/studio/talks/own-talks";
import { pageModel } from "@/lib/platform/me/visit";
import { partyOf } from "@/lib/platform/talks/own";

export const metadata: Metadata = { title: "Messages" };

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  return <OwnTalks party={partyOf(await pageModel((await params).model))} />;
}
