import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { imagePath } from "@/components/site-builder/parts";
import { SitePageView } from "@/components/site-builder/site-page";
import { SiteStructuredData } from "@/components/site-builder/structured-data";
import type { View } from "@/components/site-builder/view";
import { pageMember } from "@/lib/platform/session";
import { loadImages, loadLiveSite, loadPreview, loadPublicModels } from "@/lib/platform/site/public";
import { pageImages, pagePath, readPath } from "@/lib/platform/site/rules";
import { searchText } from "@/lib/platform/site/words";
import { siteAddress } from "@/lib/server/address";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ handle: string; path?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Finds the page and what it shows. `?draft=1` and `?version=3` are previews for the workspace's own managers. */
async function find({ params, searchParams }: Props) {
  const [{ handle, path }, query] = await Promise.all([params, searchParams]);
  const version = typeof query.version === "string" && /^\d{1,6}$/.test(query.version) ? Number(query.version) : null;
  const preview = version !== null ? `?version=${version}` : query.draft === "1" ? "?draft=1" : "";
  const place = readPath(path);
  const org = preview ? (await pageMember(handle, "manage")).org : null;
  const site = org ? await loadPreview(org.id, org.kind, org.handle, version) : await loadLiveSite(handle);
  const page = site?.doc.pages.find((p) => p.slug === place?.slug);
  if (!site || !place || !page || (place.lang === "fr" && !site.doc.settings.french)) notFound();
  const images = await loadImages(site.orgId, JSON.stringify([...new Set(pageImages(page))]));
  const sent = query.sent === "1" ? "yes" : query.sent === "0" ? "no" : null;
  return { site, page, lang: place.lang, preview, version, images, sent } satisfies Omit<View, "models"> & { version: number | null };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { site, page, lang, preview, images } = await find(props);
  const { title, description } = searchText(site.doc, page, lang);
  const address = await siteAddress();
  const url = (language: "en" | "fr") => address + pagePath(site.handle, page.slug, language);
  const photo = pageImages(page).map((id) => images.get(id)).find(Boolean);
  return {
    title,
    description,
    alternates: { canonical: url(lang), ...(site.doc.settings.french && { languages: { en: url("en"), fr: url("fr"), "x-default": url("en") } }) },
    openGraph: { type: "website", title, description, url: url(lang), siteName: site.doc.settings.name, locale: lang === "fr" ? "fr_FR" : "en_GB", ...(photo && { images: [{ url: address + imagePath(site.handle, photo.id), width: photo.width, height: photo.height, alt: photo.alt_en }] }) },
    ...(preview && { robots: { index: false, follow: false } }),
  };
}

export default async function Page(props: Props) {
  const { version, ...found } = await find(props);
  const models = found.page.sections.some((s) => s.type === "models") ? await loadPublicModels(found.site.orgId) : [];
  const view: View = { ...found, models };
  const banner = view.preview && (
    <p className="max-w-none bg-ink px-5 py-3 text-center font-semibold text-page">
      {version === null ? "Draft preview." : `Preview of version ${version}.`} Visitors can’t see this. <a href={`/studio/${view.site.handle}/site${version === null ? "" : "/versions"}`} className="underline underline-offset-4">Back to the studio</a>
    </p>
  );
  return (
    <>
      {!view.preview && <SiteStructuredData view={view} address={await siteAddress()} />}
      <SitePageView view={view} banner={banner} />
    </>
  );
}
