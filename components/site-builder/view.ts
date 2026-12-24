import type { ModelAbout } from "@/lib/platform/models/about";
import type { OpenCall } from "@/lib/platform/castings/calls";
import type { Wanted } from "@/lib/platform/site/filter";
import type { PostLine } from "@/lib/platform/site/posts";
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
  words?: ModelAbout;
  /** The model a visitor wants to ask about, when they came to the contact form from that model's page. */
  about?: PublicModel;
  /** The real sizes of that model's photos. */
  sizes: Map<string, { width: number; height: number }>;
  /** What follows /m/<handle>/ in the address. */
  slug: string;
  /** Added to links while previewing, so the next page is a preview too. Empty for visitors. */
  preview: string;
  /** Whether people can apply to join from this site. */
  applying: boolean;
  /** Whether any news is out. */
  news: boolean;
  /** Whether there are roles to apply for. */
  casting: boolean;
  /** What the sections for news and castings show. */
  posts: PostLine[];
  roles: OpenCall[];
  /** What a visitor asked to see in a list of models. */
  wanted: Wanted;
  /** Drawn beside the editor: each section can be found by its id, and nothing moves. */
  editing: boolean;
  /** What happened to a message sent without JavaScript. */
  sent: "yes" | "no" | null;
};
