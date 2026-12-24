import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { ApplyPage } from "@/components/site-builder/apply-page";
import { CallsPage } from "@/components/site-builder/calls-page";
import { imagePath, modelPhotoPath } from "@/components/site-builder/parts";
import { NewsList, NewsPost } from "@/components/site-builder/news-pages";
import { SitePageView } from "@/components/site-builder/site-page";
import { SiteStructuredData } from "@/components/site-builder/structured-data";
import type { View } from "@/components/site-builder/view";
import { todayIn } from "@/lib/platform/bookings/days";
import { type OpenCall, openCalls } from "@/lib/platform/castings/calls";
import { modelAbout } from "@/lib/platform/models/about";
import { type ApplySettings, applySettings } from "@/lib/platform/models/applications";
import { pageMember } from "@/lib/platform/session";
import { hasNews, type Post, postAt, type PostLine, shownPosts } from "@/lib/platform/site/posts";
import { loadImages, loadLiveSite, loadPhotoSizes, loadPreview, loadPublicModels, movedTo } from "@/lib/platform/site/public";
import { letterIcon } from "@/lib/platform/site/icon";
import { isProgram, pageImages, pagePath, readPath, shownDoc } from "@/lib/platform/site/rules";
import { withPreview } from "@/lib/platform/site/previews";
import { readWanted } from "@/lib/platform/site/filter";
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
  const member = preview ? await pageMember(handle, "manage") : null;
  const loaded = member ? await loadPreview(member.org, version) : await loadLiveSite(handle);
  // `&edit=` is the picture beside the editor, which has what this person hasn’t saved yet.
  const edit = member && version === null && typeof query.edit === "string" ? query.edit : "";
  const site = loaded && member && edit ? { ...loaded, doc: shownDoc(await withPreview(member, edit, loaded.doc)) } : loaded;
  const today = site ? todayIn(site.timezone) : "";
  const [join, calls, news] = site ? await Promise.all([applySettings(site.orgId), openCalls(site.orgId, today), hasNews(site.orgId, today)]) : [null, [], false];
  const call = calls.find((c) => c.role_id === query.role) ?? null;
  const written = place?.model ? site && listing(site.doc.pages) : site?.doc.pages.find((p) => p.slug === place?.slug);
  // The form to join and the list of castings have no page of their own, so they borrow the home page's place in the site.
  const applyHere = !written && place?.slug === "apply" && (join?.open === true || call !== null);
  const callsHere = !written && place?.slug === "castings";
  const newsPage = typeof query.page === "string" && /^[1-9]\d{0,2}$/.test(query.page) ? Number(query.page) : 1;
  const list = site && !written && place?.slug === "news" ? { ...(await shownPosts(site.orgId, today, newsPage)), page: newsPage } : null;
  const post = site && place?.post ? await postAt(site.orgId, today, place.post, preview !== "") : null;
  const page = applyHere || callsHere || list || post ? site && { ...site.doc.pages[0], id: place!.slug, slug: place!.slug, sections: [] } : written;
  if (site && place && !place.model && !page) {
    const now = await movedTo(site, place.slug);
    if (now) permanentRedirect(pagePath(handle, now, place.lang) + preview);
  }
  if (!site || !place || !page || (place.lang === "fr" && !site.doc.settings.french)) notFound();
  const about = typeof query.about === "string" && page.sections.some((s) => s.type === "contact") ? query.about : null;
  const listed = place.model || about || page.sections.some((s) => s.type === "models");
  const latest = page.sections.some((s) => s.type === "news");
  // Sections with news or models only ask for what they show.
  const posts = page.sections.some((s) => s.type === "news") ? (await shownPosts(site.orgId, today, 1)).posts : [];
  const [images, models] = await Promise.all([loadImages(site.orgId, JSON.stringify([...new Set([...(place.model ? [] : pageImages(page)), ...[...(list?.posts ?? []), ...posts].map((one) => one.image), post?.image ?? "", site.doc.settings.logo ?? ""])])), listed ? loadPublicModels(site.orgId) : []]);
  const asked = about ? models.find((m) => m.id === about) : undefined;
  const model = place.model ? models.find((m) => m.id === place.model && m.photos.length) : undefined;
  if (place.model && !model) notFound();
  const sent = query.sent === "1" ? "yes" : query.sent === "0" ? "no" : null;
  return { site, page, lang: place.lang, preview, version, images, models, model, about: asked, slug: place.slug, applying: join?.open === true, casting: calls.length > 0, news, list, post, join: applyHere ? join : null, call, calls: callsHere ? calls : null, sent, posts, roles: calls, wanted: readWanted(query), editing: edit !== "" } satisfies Omit<View, "sizes"> & { version: number | null; join: ApplySettings | null; call: OpenCall | null; calls: OpenCall[] | null; list: { posts: PostLine[]; page: number; more: boolean } | null; post: Post | null };
}

/** The start of a model's biography, cut at a word, for search engines. */
async function storyOf(orgId: string, id: string, lang: "en" | "fr") {
  const { bio_en, bio_fr } = await modelAbout(orgId, id);
  const story = ((lang === "fr" && bio_fr) || bio_en).replace(/\s+/g, " ");
  return story.length > 160 ? `${story.slice(0, 158).replace(/\s\S*$/, "")}…` : story || undefined;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { site, page, lang, preview, images, model, slug, join, call, calls, list, post } = await find(props);
  const say = (words: { en: string; fr: string }) => (lang === "fr" && words.fr) || words.en;
  const { title, description } = post ? { title: `${say(post.title)}, ${site.doc.settings.name}`, description: say(post.summary) || undefined } : list ? { title: `${siteWords[lang].news}, ${site.doc.settings.name}`, description: undefined } : calls ? { title: `${siteWords[lang].calls}, ${site.doc.settings.name}`, description: undefined } : join ? { title: `${call ? siteWords[lang].applyFor.replace("{name}", () => call.title_en) : siteWords[lang].apply}, ${site.doc.settings.name}`, description: undefined } : model ? { title: `${model.name}, ${site.doc.settings.name}`, description: await storyOf(site.orgId, model.id, lang) } : searchText(site.doc, page, lang);
  const address = await siteAddress();
  const url = (language: "en" | "fr") => address + pagePath(site.handle, slug, language);
  const photo = [...pageImages(page), post?.image ?? ""].map((id) => images.get(id)).find(Boolean);
  const face = model && [{ url: address + modelPhotoPath(site.handle, model.photos[0]), alt: siteWords[lang].photo.replace("{name}", () => model.name) }];
  return {
    title,
    description,
    // Their own letter in the browser’s tab, not ours.
    icons: { icon: { url: letterIcon(site.doc.settings.name), type: "image/svg+xml" } },
    manifest: null,
    alternates: { canonical: url(lang), ...((list || post) && { types: { "application/rss+xml": `${address}/m/${site.handle}/news.xml` } }), ...(site.doc.settings.french && { languages: { en: url("en"), fr: url("fr"), "x-default": url("en") } }) },
    openGraph: { type: post ? "article" : "website", title, description, url: url(lang), siteName: site.doc.settings.name, locale: lang === "fr" ? "fr_FR" : "en_GB", ...(face && { images: face }), ...(photo && { images: [{ url: address + imagePath(site.handle, photo.id), width: photo.width, height: photo.height, alt: photo.alt_en }] }) },
    ...((preview || (page.noindex && !model)) && { robots: { index: false, follow: !preview } }),
  };
}

export default async function Page(props: Props) {
  const { version, join, call, calls, list, post, ...found } = await find(props);
  const { model, site } = found;
  const [sizes, words] = await Promise.all([
    model ? loadPhotoSizes(site.orgId, model.photos) : new Map(),
    model && modelAbout(site.orgId, model.id),
    !found.preview && !isProgram((await headers()).get("user-agent")) && countVisit(site.orgId, site.timezone, found.slug),
  ]);
  const view: View = { ...found, sizes, words };
  const banner = view.preview && !view.editing && (
    <p className="max-w-none bg-ink px-5 py-3 text-center font-semibold text-page">
      {version === null ? "Draft preview." : `Preview of version ${version}.`} Visitors can’t see this. <a href={`/studio/${view.site.handle}/site${version === null ? "" : "/versions"}`} className="underline underline-offset-4">Back to the studio</a>
    </p>
  );
  return (
    <>
      {!view.preview && <SiteStructuredData view={view} post={post} address={await siteAddress()} />}
      <SitePageView view={view} banner={banner}>{post ? <NewsPost view={view} post={post} /> : list ? <NewsList view={view} {...list} /> : calls ? <CallsPage view={view} calls={calls} /> : join && <ApplyPage view={view} settings={join} call={call} />}</SitePageView>
    </>
  );
}
