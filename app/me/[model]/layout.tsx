import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Top } from "@/components/me/top";
import { getAccess } from "@/lib/platform/me/access";
import { modelsOf, pageModel } from "@/lib/platform/me/visit";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your work", robots: { index: false } };

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ model: string }> }) {
  const { model_id, org_id, name, org, user } = await pageModel((await params).model);
  const [models, access] = await Promise.all([modelsOf(user.id), getAccess(org_id)]);
  return (
    <>
      <a href="#main" className="absolute left-4 z-50 -translate-y-24 rounded-[10px] bg-ink px-4 py-3 font-semibold text-page focus:translate-y-4 print:hidden">Skip to the page</a>
      <Top id={model_id} name={name} org={org} several={models.length > 1} pay={access.pay} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-[920px] px-[max(4vw,18px)] pt-7 pb-24 outline-none">{children}</main>
    </>
  );
}
