import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Castings, Consents, Jobs, Memos, Plans } from "@/components/me/work";
import { OwnDates } from "@/components/studio/models/own-dates";
import { Card } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { loadOwnWork, openLink } from "@/lib/platform/models/own-page";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your bookings", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const link = await openLink(token);
  if (!link) notFound();
  const work = await loadOwnWork(link);
  const all = { path: `s/models/${token}`, work };
  return (
    <main className="mx-auto grid max-w-[760px] gap-5 px-[max(4vw,18px)] py-10">
      <header>
        <h1 className="text-[38px] wrap-anywhere">{link.name}</h1>
        <p className="mt-1 text-soft">Your work with {link.org}. This page is private and works until {shortDay(link.expires_on)}, so don’t pass the link on.</p>
      </header>
      <Memos {...all} />
      <Jobs {...all} />
      <Castings {...all} />
      <Consents {...all} />
      <Plans work={work} />
      <Card title="Dates you can’t work"><OwnDates path={all.path} dates={work.dates} today={work.today} /></Card>
    </main>
  );
}
