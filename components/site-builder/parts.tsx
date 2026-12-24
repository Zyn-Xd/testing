import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { linkHref, modelSlug, pagePath } from "@/lib/platform/site/rules";
import type { PublicModel } from "@/lib/platform/site/public";
import type { SectionOf, SectionType, SiteButton, Tone } from "@/lib/platform/site/types";
import { inLang } from "@/lib/platform/site/words";
import type { Both } from "@/lib/types";
import type { View } from "./view";

export type SectionProps<T extends SectionType> = { view: View; section: SectionOf<T>; main: boolean };
/** The empty space around a section. A theme can make it closer or airier. */
export const space = "wide-gutter py-(--space-y,clamp(56px,8vw,120px))";
export const tones: Record<Tone, string> = { plain: "", tinted: "bg-card", strong: "bg-(--accent) text-(--on-accent)" };
export const lead = "text-[clamp(19px,1.7vw,24px)] leading-[1.45]";

/** Blank lines in the text start a new paragraph. */
export function Words({ view, text, className }: { view: View; text: Both; className?: string }) {
  const { children, lang } = { lang: undefined, ...inLang(view.lang, text) };
  if (!children) return null;
  return <div lang={lang} className={cn("grid gap-[1em]", className)}>{children.split(/\n\s*\n/).map((part, i) => <p key={i} className="whitespace-pre-line">{part}</p>)}</div>;
}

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
  // The form to join isn’t there while it is closed, so neither is a button to it.
  if (!href || !button.label.en || (button.to === "site:apply" && !view.applying)) return null;
  return <a href={/^(page|site):/.test(button.to) ? href + view.preview : href} className={cn(siteButton(strong), "justify-self-start")} {...inLang(view.lang, button.label)} />;
}

export const Heading = ({ main, className, ...rest }: ComponentProps<"h2"> & { main: boolean }) => {
  const Tag = main ? "h1" : "h2";
  return rest.children ? <Tag className={cn("site-heading break-words", main ? "text-(length:--h1)" : "text-(length:--h2)", className)} {...rest} /> : null;
};
