import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AreaTop } from "@/components/studio/area-top";
import { clientsOf, markLooked, pageClient } from "@/lib/platform/client-area/visit";
import { modelsOf } from "@/lib/platform/me/visit";
import { partyOf, unreadOwn } from "@/lib/platform/talks/own";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your bookings", robots: { index: false } };

const places = [{ path: "", name: "Home" }, { path: "models", name: "Models for you" }, { path: "bookings", name: "Bookings" }, { path: "messages", name: "Messages" }, { path: "requests", name: "Requests" }, { path: "papers", name: "Papers" }];

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ client: string }> }) {
  const visit = await pageClient((await params).client);
  const { client_id, name, org, user } = visit;
  const [clients, models, unread] = await Promise.all([clientsOf(user.id), modelsOf(user.id), unreadOwn(partyOf(visit)), markLooked(visit)]);
  return (
    <>
      <a href="#main" className="absolute left-4 z-50 -translate-y-24 rounded-[10px] bg-ink px-4 py-3 font-semibold text-page focus:translate-y-4 print:hidden">Skip to the page</a>
      <AreaTop base={`/client/${client_id}`} name={org} org={`for ${name}`} several={clients.length + models.length > 1} places={places.map((place) => ({ ...place, count: place.path === "messages" ? unread : 0 }))} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-[920px] px-[max(4vw,18px)] pt-7 pb-24 outline-none">{children}</main>
    </>
  );
}
