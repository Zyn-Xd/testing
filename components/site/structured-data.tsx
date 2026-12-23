import { photoUrl } from "@/lib/photos";
import type { SiteData } from "@/lib/types";

/** Tells search engines who the site is about. Rendered on the server only. */
export function StructuredData({ data, address }: { data: SiteData; address: string }) {
  const { name, city, instagram } = data.content;
  const handle = instagram.match(/^@?([\w.]+)$/)?.[1];
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    jobTitle: "Model",
    url: `${address}/demo`,
    image: address + photoUrl("hero", data.photos),
    homeLocation: { "@type": "City", name: city },
    ...(handle && { sameAs: [`https://www.instagram.com/${handle}/`] }),
  };
  // "<" is escaped so saved words can't close the script early.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replaceAll("<", "\\u003c") }} />;
}
