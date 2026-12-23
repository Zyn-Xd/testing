import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { ApplyPage } from "@/components/site-builder/apply-page";
import { CallsPage } from "@/components/site-builder/calls-page";
import { imagePath, modelPhotoPath } from "@/components/site-builder/parts";
import { SitePageView } from "@/components/site-builder/site-page";
import { SiteStructuredData } from "@/components/site-builder/structured-data";
import type { View } from "@/components/site-builder/view";
import { todayIn } from "@/lib/platform/bookings/days";
import { type OpenCall, openCalls } from "@/lib/platform/castings/calls";
import { modelAbout } from "@/lib/platform/models/about";
import { type ApplySettings, applySettings } from "@/lib/platform/models/applications";
import { pageMember } from "@/lib/platform/session";
import { loadImages, loadLiveSite, loadPhotoSizes, loadPreview, loadPublicModels, movedTo } from "@/lib/platform/site/public";
import { letterIcon } from "@/lib/platform/site/icon";
import { isProgram, pageImages, pagePath, readPath } from "@/lib/platform/site/rules";
import type { SitePage } from "@/lib/platform/site/types";
import { countVisit } from "@/lib/platform/site/visits";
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
  const site = org ? await loadPreview(org, version) : await loadLiveSite(handle);
  const [join, calls] = site ? await Promise.all([applySettings(site.orgId), openCalls(site.orgId, todayIn(site.timezone))]) : [null, []];
  const call = calls.find((c) => c.role_id === query.role) ?? null;
  const written = place?.model ? site && listing(site.doc.pages) : site?.doc.pages.find((p) => p.slug === place?.slug);
  // The form to join and the list of castings have no page of their own, so they borrow the home page's place in the site.
  const applyHere = !written && place?.slug === "apply" && (join?.open === true || call !== null);
  const callsHere = !written && place?.slug === "castings";
  const page = applyHere || callsHere ? site && { ...site.doc.pages[0], id: place.slug, slug: place.slug, sections: [] } : written;
  if (site && place && !place.model && !page) {
    const now = await movedTo(site, place.slug);
    if (now) permanentRedirect(pagePath(handle, now, place.lang) + preview);
  }
  if (!site || !place || !page || (place.lang === "fr" && !site.doc.settings.french)) notFound();
  const about = typeof query.about === "string" && page.sections.some((s) => s.type === "contact") ? query.about : null;
  const listed = place.model || about || page.sections.some((s) => s.type === "models");
  const [images, models] = await Promise.all([loadImages(site.orgId, JSON.stringify([...new Set([...(place.model ? [] : pageImages(page)), site.doc.settings.logo ?? ""])])), listed ? loadPublicModels(site.orgId) : []]);
  const asked = about ? models.find((m) => m.id === about) : undefined;
  const model = place.model ? models.find((m) => m.id === place.model && m.photos.length) : undefined;
  if (place.model && !model) notFound();
  const sent = query.sent === "1" ? "yes" : query.sent === "0" ? "no" : null;
  return { site, page, lang: place.lang, preview, version, images, models, model, about: asked, slug: place.slug, applying: join?.open === true, casting: calls.length > 0, join: applyHere ? join : null, call, calls: callsHere ? calls : null, sent, board: typeof query.board === "string" ? query.board : "" } satisfies Omit<View, "sizes"> & { version: number | null; join: ApplySettings | null; call: OpenCall | null; calls: OpenCall[] | null };
}

/** The start of a model's biography, cut at a word, for search engines. */
async function storyOf(orgId: string, id: string, lang: "en" | "fr") {
  const { bio_en, bio_fr } = await modelAbout(orgId, id);
  const story = ((lang === "fr" && bio_fr) || bio_en).replace(/\s+/g, " ");
  return story.length > 160 ? `${story.slice(0, 158).replace(/\s\S*$/, "")}…` : story || undefined;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { site, page, lang, preview, images, model, slug, join, call, calls } = await find(props);
  const { title, description } = calls ? { title: `${siteWords[lang].calls}, ${site.doc.settings.name}`, description: undefined } : join ? { title: `${call ? siteWords[lang].applyFor.replace("{name}", () => call.title_en) : siteWords[lang].apply}, ${site.doc.settings.name}`, description: undefined } : model ? { title: `${model.name}, ${site.doc.settings.name}`, description: await storyOf(site.orgId, model.id, lang) } : searchText(site.doc, page, lang);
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
  const { version, join, call, calls, ...found } = await find(props);
  const { model, site } = found;
  const [sizes, words] = await Promise.all([
    model ? loadPhotoSizes(site.orgId, model.photos) : new Map(),
    model && modelAbout(site.orgId, model.id),
    !found.preview && !isProgram((await headers()).get("user-agent")) && countVisit(site.orgId, site.timezone, found.slug),
  ]);
  const view: View = { ...found, sizes, words };
  const banner = view.preview && (
    <p className="max-w-none bg-ink px-5 py-3 text-center font-semibold text-page">
      {version === null ? "Draft preview." : `Preview of version ${version}.`} Visitors can’t see this. <a href={`/studio/${view.site.handle}/site${version === null ? "" : "/versions"}`} className="underline underline-offset-4">Back to the studio</a>
    </p>
  );
  return (
    <>
      {!view.preview && <SiteStructuredData view={view} address={await siteAddress()} />}
      <SitePageView view={view} banner={banner}>{calls ? <CallsPage view={view} calls={calls} /> : join && <ApplyPage view={view} settings={join} call={call} />}</SitePageView>
    </>
  );
}
