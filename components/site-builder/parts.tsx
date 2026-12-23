import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { linkHref, modelSlug, pagePath } from "@/lib/platform/site/rules";
import type { PublicModel } from "@/lib/platform/site/public";
import type { SiteButton } from "@/lib/platform/site/types";
import { inLang } from "@/lib/platform/site/words";
import type { View } from "./view";

export const imagePath = (handle: string, id: string, size: "big" | "small" = "big") => `/m/${handle}/image/${id}${size === "small" ? "-s" : ""}`;

export const modelPhotoPath = (handle: string, id: string) => `/m/${handle}/model-photo/${id}`;

export const modelHref = (view: View, model: PublicModel) => pagePath(view.site.handle, modelSlug(model.id), view.lang) + view.preview;

/** A photo with its real size, so the page never jumps while it loads. Nothing when the photo is gone. */
export function Photo({ view, id, sizes, first, className }: { view: View; id: string; sizes: string; first?: boolean; className?: string }) {
  const image = view.images.get(id);
  if (!image) return null;
  const { handle } = view.site;
  const [big, small] = [imagePath(handle, id), imagePath(handle, id, "small")];
  const french = view.lang === "fr" && image.alt_fr;
  return (
    <img src={big} srcSet={`${small} ${image.small_width}w, ${big} ${image.width}w`} sizes={sizes} width={image.width} height={image.height} alt={french || image.alt_en} lang={view.lang === "fr" && !french ? "en" : undefined}
      loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} decoding="async" className={cn("block h-auto w-full rounded-(--corner) bg-card", className)} />
  );
}

const buttonLook = "inline-flex min-h-13 items-center justify-center rounded-(--button-corner) px-7 py-3 text-center text-[18px] leading-tight font-semibold no-underline underline-offset-4 hover:underline";
export const siteButton = (strong?: boolean) => cn(buttonLook, strong ? "bg-(--on-accent) text-(--accent)" : "bg-(--accent) text-(--on-accent)");

export function LinkButton({ view, button, strong }: { view: View; button: SiteButton; strong?: boolean }) {
  const href = linkHref(button.to, view.site.handle, view.site.doc.pages, view.lang);
  if (!href || !button.label.en) return null;
  return <a href={button.to.startsWith("page:") ? href + view.preview : href} className={cn(siteButton(strong), "justify-self-start")} {...inLang(view.lang, button.label)} />;
}

export const Heading = ({ main, className, ...rest }: ComponentProps<"h2"> & { main: boolean }) => {
  const Tag = main ? "h1" : "h2";
  return rest.children ? <Tag className={cn("site-heading break-words", main ? "text-(length:--h1)" : "text-(length:--h2)", className)} {...rest} /> : null;
};
