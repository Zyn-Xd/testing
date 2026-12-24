import type { ReactNode } from "react";
import { Fonts } from "@/components/fonts";
import { cn } from "@/lib/cn";
import { mainHeading, pagePath } from "@/lib/platform/site/rules";
import { fontFiles, themeCss } from "@/lib/platform/site/theme";
import { inLang, siteWords } from "@/lib/platform/site/words";
import { imagePath } from "./parts";
import { ModelPage } from "./model-page";
import { SiteSection } from "./sections";
import "./site.css";
import type { View } from "./view";

const headings = "#site .site-heading{font-weight:var(--head-weight);line-height:var(--head-line);letter-spacing:var(--head-space);text-transform:var(--head-case,none)}";
// Moving between pages fades instead of flashing, where the browser can. It is here because it must only touch these sites, and in the head because the browser asks before it draws the page.
const turning = "@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}";
// The demo site prints only its comp card. These sites print as they are.
const printing = "@media print{body>#site:not(#x){display:block!important}#site main>:not(#x){display:block!important}#site,#site *{visibility:visible}}";

/** `children` take the place of the page’s own sections. */
export function SitePageView({ view, banner, children }: { view: View; banner?: ReactNode; children?: ReactNode }) {
  const { site, page, lang, preview, model } = view;
  const { settings, pages } = site.doc;
  const words = siteWords[lang];
  const logo = view.images.get(settings.logo ?? "");
  const menu = pages.filter((p) => p.inMenu);
  const main = mainHeading(page.sections);
  const links = (className: string) => menu.map((p) => (
    <li key={p.id}><a href={pagePath(site.handle, p.slug, lang) + preview} aria-current={p.id === page.id ? (model ? "true" : "page") : undefined} className={`flex min-h-11 items-center font-semibold underline-offset-[6px] hover:underline aria-[current]:underline ${className}`} {...inLang(lang, p.name)} /></li>
  ));
  const other = lang === "en" ? "fr" : "en";
  const { header = "line", footer = "line" } = settings.theme;
  // The "quiet" top keeps the menu behind one word on every screen.
  const wideMenu = header !== "quiet";
  const name = <a href={pagePath(site.handle, "", lang) + preview} className="site-heading font-display text-[clamp(26px,3vw,36px)] break-words no-underline">{logo ? <img src={imagePath(site.handle, logo.id, "small")} alt={settings.name} width={logo.width} height={logo.height} className="block h-13 w-auto max-w-[min(260px,60vw)] object-contain object-left" /> : settings.name}</a>;
  const foot = "flex min-h-11 items-center font-semibold underline underline-offset-4";
  const own = (slug: "news" | "castings" | "apply", text: string) => <a href={pagePath(site.handle, slug, lang) + preview} aria-current={view.slug === slug ? "page" : undefined} className={foot}>{text}</a>;
  const details = (
    <ul className={cn("grid gap-1", footer === "centre" && "justify-items-center")}>
      {settings.place.en && <li {...inLang(lang, settings.place)} />}
      {settings.email && <li><a href={`mailto:${settings.email}`} className="break-words underline underline-offset-4">{settings.email}</a></li>}
      {settings.phone && <li><a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`} className="underline underline-offset-4">{settings.phone}</a></li>}
      {settings.instagram && <li><a href={`https://www.instagram.com/${settings.instagram}/`} className="underline underline-offset-4">Instagram</a></li>}
    </ul>
  );
  const more = (
    <>
      {view.news && own("news", words.news)}
      {view.casting && own("castings", words.calls)}
      {view.applying && own("apply", words.apply)}
      {settings.french && <a href={pagePath(site.handle, view.slug, other) + preview} lang={other} hrefLang={other} className={foot}>{words.other}</a>}
    </>
  );
  return (
    <div id="site" lang={lang} className={cn("min-h-svh bg-page text-ink", view.editing && "still")}>
      <Fonts files={fontFiles(settings.theme.type)} />
      <style href="site-turning" precedence="default">{turning}</style>
      <style dangerouslySetInnerHTML={{ __html: themeCss(settings.theme) + headings + printing }} />
      <a href="#content" className="absolute left-4 z-20 -translate-y-24 bg-page px-4 py-3 font-semibold focus:translate-y-4">{words.skip}</a>
      {banner}
      <header className={cn("wide-gutter relative flex min-h-21 items-center justify-between gap-8 py-3", header === "centre" && "md:flex-col md:justify-center md:gap-2 md:pt-8 md:text-center")}>
        {name}
        {menu.length > 0 && (
          <>
            {wideMenu && <nav aria-label={words.menu} className="max-md:hidden"><ul className={cn("flex flex-wrap gap-x-7", header === "centre" ? "justify-center" : "justify-end")}>{links("")}</ul></nav>}
            <details className={cn("flex-none", wideMenu && "md:hidden")}>
              <summary className="flex min-h-11 list-none items-center px-1 font-semibold [&::-webkit-details-marker]:hidden">{words.menu}</summary>
              <nav aria-label={words.menu} className="absolute inset-x-0 top-full z-10 border-y border-line bg-page"><ul className={cn("wide-gutter py-4", !wideMenu && "md:py-10")}>{links(cn("min-h-13 text-[22px]", !wideMenu && "site-heading font-display md:text-[clamp(34px,4vw,56px)] md:leading-[1.2]"))}</ul></nav>
            </details>
          </>
        )}
      </header>
      <main id="content">{children ? children : model ? <ModelPage view={view} model={model} /> : page.sections.map((section, i) => {
        const drawn = <SiteSection key={section.id} view={view} section={section} main={i === main} />;
        return view.editing ? <div key={section.id} data-section={section.id} className="contents">{drawn}</div> : drawn;
      })}</main>
      {footer === "line" ? (
        <footer className="wide-gutter flex flex-wrap items-start justify-between gap-x-14 gap-y-6 border-t border-line py-12">
          <p className="site-heading font-display text-[32px] break-words">{settings.name}</p>
          {details}
          {more}
        </footer>
      ) : footer === "centre" ? (
        <footer className="wide-gutter grid justify-items-center gap-6 border-t border-line py-16 text-center">
          <p className="site-heading font-display text-[clamp(32px,4vw,52px)] break-words">{settings.name}</p>
          {details}
          <div className="flex flex-wrap justify-center gap-x-8 empty:hidden">{more}</div>
        </footer>
      ) : (
        <footer className="wide-gutter grid gap-12 border-t border-line pt-14 pb-10">
          <div className="flex flex-wrap items-start justify-between gap-x-14 gap-y-8">{details}<div className="flex flex-wrap gap-x-8 empty:hidden">{more}</div></div>
          <p className="site-heading font-display text-[clamp(56px,12vw,190px)] break-words">{settings.name}</p>
        </footer>
      )}
    </div>
  );
}
