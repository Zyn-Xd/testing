import { pagePath, pageImages } from "@/lib/platform/site/rules";
import type { Post } from "@/lib/platform/site/posts";
import { siteWords } from "@/lib/platform/site/words";
import { imagePath, modelPhotoPath } from "./parts";
import type { View } from "./view";

/** Tells search engines who the site belongs to, any questions it answers, and when a piece of news came out. */
export function SiteStructuredData({ view: { site, page, lang, images, model, slug }, post, address }: { view: View; post: Post | null; address: string }) {
  const { settings } = site.doc;
  const home = address + pagePath(site.handle, "");
  const face = model && address + modelPhotoPath(site.handle, model.photos[0]);
  const photo = pageImages(page).find((id) => images.has(id));
  const pick = (text: { en: string; fr: string }) => (lang === "fr" && text.fr) || text.en;
  const owner = {
    "@type": site.kind === "solo" ? "Person" : "Organization",
    "@id": `${home}#owner`,
    name: settings.name,
    url: home,
    ...(settings.logo && images.has(settings.logo) && site.kind !== "solo" && { logo: address + imagePath(site.handle, settings.logo) }),
    ...(settings.email && { email: settings.email }),
    ...(settings.phone && { telephone: settings.phone }),
    ...(settings.place.en && { address: pick(settings.place) }),
    ...(settings.instagram && { sameAs: [`https://www.instagram.com/${settings.instagram}/`] }),
  };
  const questions = (model ? [] : page.sections).flatMap((s) => (s.type === "questions" ? s.questions : []));
  const here = address + pagePath(site.handle, slug, lang);
  const article = post && {
    "@type": "NewsArticle", headline: pick(post.title), datePublished: post.publishOn, mainEntityOfPage: here, inLanguage: lang, author: { "@id": owner["@id"] }, publisher: { "@id": owner["@id"] },
    ...(post.summary.en && { description: pick(post.summary) }),
    ...(images.has(post.image) && { image: address + imagePath(site.handle, post.image) }),
  };
  // The way back up from a page that isn't in the menu: a model, or a piece of news.
  const above = model ? [{ name: pick(page.name), slug: page.slug }] : post ? [{ name: siteWords[lang].news, slug: "news" }] : [];
  const trail = above.length > 0 && [{ name: settings.name, slug: "" }, ...above.filter((step) => step.slug), { name: model?.name ?? pick(post!.title), slug }];
  const graph = [
    owner,
    ...(article ? [article] : []),
    { "@type": questions.length ? "FAQPage" : "WebPage", url: here, name: model?.name ?? (post ? pick(post.title) : slug === "news" ? siteWords[lang].news : pick(page.title) || pick(page.name)), inLanguage: lang, about: { "@id": owner["@id"] },
      ...(face && { primaryImageOfPage: face }),
      ...(photo && { primaryImageOfPage: address + imagePath(site.handle, photo) }),
      ...(questions.length && { mainEntity: questions.map((q) => ({ "@type": "Question", name: pick(q.q), acceptedAnswer: { "@type": "Answer", text: pick(q.a) } })) }) },
    ...(trail ? [{ "@type": "BreadcrumbList", itemListElement: trail.map((step, i) => ({ "@type": "ListItem", position: i + 1, name: step.name, item: address + pagePath(site.handle, step.slug, lang) })) }] : []),
  ];
  // "<" is escaped so saved words can't close the script early.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c") }} />;
}
