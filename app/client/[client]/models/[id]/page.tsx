import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientAnswer } from "@/components/studio/castings/client-answer";
import { ModelLook } from "@/components/studio/castings/model-look";
import { ButtonLink, PageHead } from "@/components/studio/ui";
import { openClientPackage } from "@/lib/platform/client-area/packages";
import { pageClient } from "@/lib/platform/client-area/visit";
import { Refuse } from "@/lib/server/http";

export const metadata: Metadata = { title: "Models for you" };

export default async function Page({ params }: { params: Promise<{ client: string; id: string }> }) {
  const { client, id } = await params;
  const visit = await pageClient(client);
  const pack = await openClientPackage(visit, id).catch((error: unknown) => {
    if (error instanceof Refuse) return null;
    throw error;
  });
  if (!pack) notFound();
  const path = `studio/as/${client}/packages/${id}`;
  return (
    <>
      <PageHead title={pack.title} note={`From ${visit.org}. They see your answers and comments.`}><ButtonLink href={`/client/${client}/requests?set=${id}`}>Ask to book</ButtonLink><ButtonLink href={`/client/${client}/models`} look="quiet">All sets</ButtonLink></PageHead>
      {pack.intro && <p className="mb-6 whitespace-pre-line wrap-anywhere">{pack.intro}</p>}
      <ol className="grid gap-5">
        {pack.models.map((model, i) => (
          <li key={model.id} className="rounded-[14px] border border-line bg-field p-5 sm:p-7">
            <h2 className="text-3xl wrap-anywhere">{`${i + 1}. ${model.name}`}</h2>
            {model.note && <p className="mt-2 whitespace-pre-line wrap-anywhere">{model.note}</p>}
            <ModelLook path={path} model={model}><ClientAnswer path={path} model={{ id: model.id, name: model.name, answer: model.answer, comment: model.comment }} /></ModelLook>
          </li>
        ))}
      </ol>
      {!pack.models.length && <p>There’s nobody in this set at the moment.</p>}
    </>
  );
}
