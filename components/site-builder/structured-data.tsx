import { pagePath, pageImages } from "@/lib/platform/site/rules";
import { imagePath, modelPhotoPath } from "./parts";
import type { View } from "./view";

/** Tells search engines who the site belongs to, and any questions it answers. */
export function SiteStructuredData({ view: { site, page, lang, images, model, slug }, address }: { view: View; address: string }) {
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
  const graph = [
    owner,
    { "@type": questions.length ? "FAQPage" : "WebPage", url: address + pagePath(site.handle, slug, lang), name: model?.name ?? (pick(page.title) || pick(page.name)), inLanguage: lang, about: { "@id": owner["@id"] },
      ...(face && { primaryImageOfPage: face }),
      ...(photo && { primaryImageOfPage: address + imagePath(site.handle, photo) }),
      ...(questions.length && { mainEntity: questions.map((q) => ({ "@type": "Question", name: pick(q.q), acceptedAnswer: { "@type": "Answer", text: pick(q.a) } })) }) },
  ];
  // "<" is escaped so saved words can't close the script early.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c") }} />;
}
