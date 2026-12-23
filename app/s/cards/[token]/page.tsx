import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompCard } from "@/components/studio/models/comp-card";
import { PrintButton } from "@/components/studio/models/print-button";
import { shortDay } from "@/lib/platform/bookings/days";
import { openCard } from "@/lib/platform/models/cards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Comp card", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const card = await openCard(token);
  if (!card) notFound();
  const [cover, ...others] = card.photos.map((id) => `/api/s/cards/${token}/photos/${id}`);
  return (
    <main className="mx-auto max-w-[1080px] px-[max(4vw,18px)] py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[38px] wrap-anywhere">{card.name}</h1>
          <p className="mt-1 text-soft">{`Sent by ${card.org}. This page works until ${shortDay(card.expires_on)}.`}</p>
        </div>
        <PrintButton />
      </header>
      <CompCard name={card.name} agency={card.org} cover={cover} others={others} measurements={card.measurements} />
    </main>
  );
}
