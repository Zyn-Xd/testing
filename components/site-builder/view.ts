import type { PublicModel, PublicSite } from "@/lib/platform/site/public";
import type { SiteImage, SitePage } from "@/lib/platform/site/types";
import type { Lang } from "@/lib/types";

/** What every part of a public page needs to know. */
export type View = {
  site: PublicSite;
  page: SitePage;
  lang: Lang;
  images: Map<string, SiteImage>;
  models: PublicModel[];
  /** Added to links while previewing, so the next page is a preview too. Empty for visitors. */
  preview: string;
  /** What happened to a message sent without JavaScript. */
  sent: "yes" | "no" | null;
};
