import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientAnswer } from "@/components/studio/castings/client-answer";
import { ModelLook } from "@/components/studio/castings/model-look";
import { dayName } from "@/lib/format";
import { openPackage } from "@/lib/platform/castings/shared";

export const dynamic = "force-dynamic";
// The address is the key, so it mustn't be passed on to other sites or kept by search engines.
export const metadata: Metadata = { title: "Models for you to look at", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await openPackage(token);
  if (!shared) notFound();
  return (
    <main className="mx-auto max-w-[1080px] px-[max(4vw,18px)] py-12">
      <p className="mb-3 font-semibold">From {shared.org}</p>
      <h1 className="text-[42px] wrap-anywhere sm:text-6xl">{shared.title}</h1>
      {shared.intro && <p className="mt-5 whitespace-pre-line wrap-anywhere">{shared.intro}</p>}
      <p className="mt-5 text-soft">Say yes, maybe or no to each person. {shared.org} sees your answers and comments. This link works until {dayName(shared.ends)}.</p>
      <ol className="mt-8 grid gap-5">
        {shared.models.map((model, i) => (
          <li key={model.id} className="rounded-[28px] border-2 border-line p-5 sm:p-7">
            <h2 className="text-4xl wrap-anywhere">{i + 1}. {model.name}</h2>
            {model.note && <p className="mt-2 whitespace-pre-line wrap-anywhere">{model.note}</p>}
            <ModelLook path={`s/castings/${token}`} model={model}>
              <ClientAnswer path={`s/castings/${token}`} model={{ id: model.id, name: model.name, answer: model.answer, comment: model.comment }} />
            </ModelLook>
          </li>
        ))}
      </ol>
      {!shared.models.length && <p className="mt-8">There’s nobody in this package at the moment.</p>}
    </main>
  );
}
