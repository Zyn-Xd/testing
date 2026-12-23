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
  /** Set on a model's own page. `page` is then the page that lists the models. */
  model?: PublicModel;
  /** The real sizes of that model's photos. */
  sizes: Map<string, { width: number; height: number }>;
  /** What follows /m/<handle>/ in the address. */
  slug: string;
  /** Added to links while previewing, so the next page is a preview too. Empty for visitors. */
  preview: string;
  /** What happened to a message sent without JavaScript. */
  sent: "yes" | "no" | null;
};
