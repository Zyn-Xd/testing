import { notFound } from "next/navigation";
import { PageEditor } from "@/components/studio/site/page-editor";
import { pageMember } from "@/lib/platform/session";
import { chosenModels, findDraft, listImages } from "@/lib/platform/site/data";
import { siteAddress } from "@/lib/server/address";

export const metadata = { title: "Website page" };

export default async function Page({ params }: { params: Promise<{ org: string; page: string }> }) {
  const { org: handle, page: id } = await params;
  const { org } = await pageMember(handle, "manage");
  const [draft, images, models] = await Promise.all([findDraft(org.id), listImages(org.id), chosenModels(org.id)]);
  const page = draft?.pages.find((p) => p.id === id);
  if (!draft || !page) notFound();
  return (
    <>
      <h2 className="mb-5 text-4xl break-words">{page.name.en}</h2>
      <PageEditor key={page.id} handle={org.handle} start={page} images={images} french={draft.site.settings.french} site={draft.site.settings.name} address={await siteAddress()} around={draft.pages.map(({ id, kind }) => ({ id, kind }))} pages={draft.pages.map((p) => ({ id: p.id, name: p.name.en }))} models={models.map(({ id, name }) => ({ id, name }))} boards={[...new Set(models.map((m) => m.board).filter(Boolean))].sort()} />
    </>
  );
}
