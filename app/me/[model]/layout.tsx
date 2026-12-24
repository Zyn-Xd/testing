import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AreaTop } from "@/components/studio/area-top";
import { clientsOf } from "@/lib/platform/client-area/visit";
import { getAccess } from "@/lib/platform/me/access";
import { places } from "@/lib/platform/me/places";
import { modelsOf, pageModel } from "@/lib/platform/me/visit";
import { partyOf, unreadOwn } from "@/lib/platform/talks/own";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your work", robots: { index: false } };

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const { model_id, org_id, name, org, user } = visit;
  const [models, clients, access, unread] = await Promise.all([modelsOf(user.id), clientsOf(user.id), getAccess(org_id), unreadOwn(partyOf(visit))]);
  return (
    <>
      <a href="#main" className="absolute left-4 z-50 -translate-y-24 rounded-[10px] bg-ink px-4 py-3 font-semibold text-page focus:translate-y-4 print:hidden">Skip to the page</a>
      <AreaTop base={`/me/${model_id}`} name={name} org={org} several={models.length + clients.length > 1} places={places.filter(({ path }) => access.pay || path !== "pay").map((place) => ({ ...place, count: place.path === "messages" ? unread : 0 }))} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-[920px] px-[max(4vw,18px)] pt-7 pb-24 outline-none">{children}</main>
    </>
  );
}
