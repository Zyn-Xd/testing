import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ApplyPage } from "@/components/site-builder/apply-page";
import { imagePath, modelPhotoPath } from "@/components/site-builder/parts";
import { SitePageView } from "@/components/site-builder/site-page";
import { SiteStructuredData } from "@/components/site-builder/structured-data";
import type { View } from "@/components/site-builder/view";
import { modelAbout } from "@/lib/platform/models/about";
import { type ApplySettings, applySettings } from "@/lib/platform/models/applications";
import { pageMember } from "@/lib/platform/session";
import { loadImages, loadLiveSite, loadPhotoSizes, loadPreview, loadPublicModels } from "@/lib/platform/site/public";
import { letterIcon } from "@/lib/platform/site/icon";
import { pageImages, pagePath, readPath } from "@/lib/platform/site/rules";
import type { SitePage } from "@/lib/platform/site/types";
import { searchText, siteWords } from "@/lib/platform/site/words";
import { siteAddress } from "@/lib/server/address";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ handle: string; path?: string[] }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** The page a model's own page belongs under in the menu. */
const listing = (pages: SitePage[]) => pages.find((p) => p.kind === "roster") ?? pages.find((p) => p.sections.some((s) => s.type === "models")) ?? pages[0];

/** Finds the page and what it shows. `?draft=1` and `?version=3` are previews for the workspace's own managers. */
async function find({ params, searchParams }: Props) {
  const [{ handle, path }, query] = await Promise.all([params, searchParams]);
  const version = typeof query.version === "string" && /^\d{1,6}$/.test(query.version) ? Number(query.version) : null;
  const preview = version !== null ? `?version=${version}` : query.draft === "1" ? "?draft=1" : "";
  const place = readPath(path);
  const org = preview ? (await pageMember(handle, "manage")).org : null;
  const site = org ? await loadPreview(org.id, org.kind, org.handle, version) : await loadLiveSite(handle);
  const join = site ? await applySettings(site.orgId) : null;
  const written = place?.model ? site && listing(site.doc.pages) : site?.doc.pages.find((p) => p.slug === place?.slug);
  // The form to join has no page of its own, so it borrows the home page's place in the site.
  const applyHere = !written && place?.slug === "apply" && join?.open === true;
  const page = applyHere ? site && { ...site.doc.pages[0], id: "apply", slug: "apply", sections: [] } : written;
  if (!site || !place || !page || (place.lang === "fr" && !site.doc.settings.french)) notFound();
  const about = typeof query.about === "string" && page.sections.some((s) => s.type === "contact") ? query.about : null;
  const listed = place.model || about || page.sections.some((s) => s.type === "models");
  const [images, models] = await Promise.all([loadImages(site.orgId, JSON.stringify(place.model ? [] : [...new Set(pageImages(page))])), listed ? loadPublicModels(site.orgId) : []]);
  const asked = about ? models.find((m) => m.id === about) : undefined;
  const model = place.model ? models.find((m) => m.id === place.model && m.photos.length) : undefined;
  if (place.model && !model) notFound();
  const sent = query.sent === "1" ? "yes" : query.sent === "0" ? "no" : null;
  return { site, page, lang: place.lang, preview, version, images, models, model, about: asked, slug: place.slug, applying: join?.open === true, join: applyHere ? join : null, sent } satisfies Omit<View, "sizes"> & { version: number | null; join: ApplySettings | null };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { site, page, lang, preview, images, model, slug, join } = await find(props);
  const { title, description } = join ? { title: `${siteWords[lang].apply}, ${site.doc.settings.name}`, description: undefined } : model ? { title: `${model.name}, ${site.doc.settings.name}`, description: undefined } : searchText(site.doc, page, lang);
  const address = await siteAddress();
  const url = (language: "en" | "fr") => address + pagePath(site.handle, slug, language);
  const photo = pageImages(page).map((id) => images.get(id)).find(Boolean);
  const face = model && [{ url: address + modelPhotoPath(site.handle, model.photos[0]), alt: siteWords[lang].photo.replace("{name}", () => model.name) }];
  return {
    title,
    description,
    // Their own letter in the browser’s tab, not ours.
    icons: { icon: { url: letterIcon(site.doc.settings.name), type: "image/svg+xml" } },
    manifest: null,
    alternates: { canonical: url(lang), ...(site.doc.settings.french && { languages: { en: url("en"), fr: url("fr"), "x-default": url("en") } }) },
    openGraph: { type: "website", title, description, url: url(lang), siteName: site.doc.settings.name, locale: lang === "fr" ? "fr_FR" : "en_GB", ...(face && { images: face }), ...(photo && { images: [{ url: address + imagePath(site.handle, photo.id), width: photo.width, height: photo.height, alt: photo.alt_en }] }) },
    ...(preview && { robots: { index: false, follow: false } }),
  };
}

export default async function Page(props: Props) {
  const { version, join, ...found } = await find(props);
  const { model, site } = found;
  const [sizes, words] = model ? await Promise.all([loadPhotoSizes(site.orgId, model.photos), modelAbout(site.orgId, model.id)]) : [new Map(), undefined];
  const view: View = { ...found, sizes, words };
  const banner = view.preview && (
    <p className="max-w-none bg-ink px-5 py-3 text-center font-semibold text-page">
      {version === null ? "Draft preview." : `Preview of version ${version}.`} Visitors can’t see this. <a href={`/studio/${view.site.handle}/site${version === null ? "" : "/versions"}`} className="underline underline-offset-4">Back to the studio</a>
    </p>
  );
  return (
    <>
      {!view.preview && <SiteStructuredData view={view} address={await siteAddress()} />}
      <SitePageView view={view} banner={banner}>{join && <ApplyPage view={view} settings={join} />}</SitePageView>
    </>
  );
}
