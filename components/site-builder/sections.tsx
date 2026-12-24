import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { measurementFacts } from "@/lib/platform/models/facts";
import { choices, matching } from "@/lib/platform/site/filter";
import type { PublicModel } from "@/lib/platform/site/public";
import { cardRows, FINDABLE, nameHas, pagePath } from "@/lib/platform/site/rules";
import type { Section, SectionOf } from "@/lib/platform/site/types";
import { inLang, siteWords } from "@/lib/platform/site/words";
import { ContactForm } from "./contact-form";
import { Filters } from "./filters";
import { CallsSection, Clients, Hours, NewsSection, Services, Split, Statement, Steps, Team } from "./more-sections";
import { Heading, lead, LinkButton, modelHref, modelPhotoPath, Photo, type SectionProps as Props, space, tones, Words } from "./parts";
import { Slides } from "./slides";
import type { View } from "./view";

/** The models the page lists, for an opening that has no photo of its own. */
function openingModels(view: View) {
  const list = view.page.sections.find((s) => s.type === "models");
  return list ? shownModels(view, list).filter((m) => m.photo).slice(0, 6) : [];
}

/** Tall photos of the models listed further down. That list has the names and the links for everyone, so this one is only for the eye and the mouse. */
function Reel({ view, models }: { view: View; models: PublicModel[] }) {
  return (
    <div aria-hidden className="reel">
      {models.map((m) => {
        const src = modelPhotoPath(view.site.handle, m.photos[1] ?? m.photo ?? "");
        const photo = <img src={src} srcSet={`${src}-s 480w, ${src} 1400w`} sizes="(min-width: 1024px) 26vw, 40vw" alt="" decoding="async" />;
        return m.photos.length ? <a key={m.id} tabIndex={-1} href={modelHref(view, m)}>{photo}</a> : <div key={m.id}>{photo}</div>;
      })}
    </div>
  );
}

function Opening({ view, section: s, main }: Props<"opening">) {
  const words = (
    <div className="arrive grid content-end gap-7">
      <Heading main={main} {...inLang(view.lang, s.heading)} />
      <Words view={view} text={s.text} className={cn(lead, "max-w-[40ch]")} />
      <LinkButton view={view} button={s.button} />
    </div>
  );
  if (s.layout === "beside" && s.image) {
    return (
      <section className="grid lg:min-h-[calc(100svh-84px)] lg:grid-cols-[7fr_5fr]">
        <div className="wide-gutter grid py-12 lg:pr-12 lg:pb-16">{words}</div>
        <div className="opening-photo max-h-[80svh] overflow-hidden max-lg:order-first lg:max-h-none"><Photo view={view} id={s.image} first sizes="(min-width: 1024px) 42vw, 100vw" className="h-full rounded-none object-cover" /></div>
      </section>
    );
  }
  if (s.layout === "wide" && s.image) {
    return (
      <section>
        <div className="opening-photo h-[clamp(300px,68svh,820px)] overflow-hidden"><Photo view={view} id={s.image} first sizes="100vw" className="h-full rounded-none object-cover" /></div>
        <div className="wide-gutter pt-10 pb-[clamp(48px,7vw,104px)]">{words}</div>
      </section>
    );
  }
  const models = main ? openingModels(view) : [];
  if (models.length > 2) {
    return (
      <section className="grid grid-rows-[auto_1fr] gap-10 pt-6 lg:min-h-[calc(100svh-84px)]">
        <div className="wide-gutter">{words}</div>
        <Reel view={view} models={models} />
      </section>
    );
  }
  return <section className="wide-gutter grid min-h-[min(72svh,820px)] py-14">{words}</section>;
}

function TextSection({ view, section: s, main }: Props<"text">) {
  return (
    <section className={cn(space, tones[s.tone])}>
      <div className={cn("grid items-start gap-x-16 gap-y-9", s.image && "lg:grid-cols-2")}>
        <div className={cn("settle grid gap-7", s.side === "left" && s.image && "lg:order-last")}>
          <Heading main={main} {...inLang(view.lang, s.heading)} />
          <Words view={view} text={s.body} className="text-[clamp(17px,1.3vw,20px)] leading-[1.6]" />
        </div>
        {s.image && <div className="site-photo"><div className="frame overflow-hidden rounded-(--corner)"><Photo view={view} id={s.image} first={main} sizes="(min-width: 1024px) 45vw, 90vw" /></div></div>}
      </div>
    </section>
  );
}

function Photos({ view, section: s, main }: Props<"photos">) {
  const photos = s.photos.filter((p) => view.images.has(p.image));
  const even = s.layout === "even";
  if (s.layout === "row") {
    const { photoRow, photosBack, photosOn } = siteWords[view.lang];
    return (
      <section className={space}>
        <Slides heading={<Heading main={main} {...inLang(view.lang, s.heading)} />} label={(view.lang === "fr" && s.heading.fr) || s.heading.en || photoRow} back={photosBack} on={photosOn}>
          {photos.map((photo, i) => (
            <li key={`${photo.image}-${i}`}>
              <figure>
                <Photo view={view} id={photo.image} first={main && i < 2} sizes="(min-width: 1024px) 40vw, 80vw" className="h-[clamp(300px,64svh,660px)]! w-auto! max-w-[82vw] object-cover" />
                {photo.caption.en && <figcaption className="mt-2.5 text-soft" {...inLang(view.lang, photo.caption)} />}
              </figure>
            </li>
          ))}
        </Slides>
      </section>
    );
  }
  return (
    <section className={space}>
      <Heading main={main} className="mb-9" {...inLang(view.lang, s.heading)} />
      <ul className={even ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-x-4 gap-y-8" : "columns-1 gap-4 sm:columns-2 lg:columns-3"}>
        {photos.map((photo, i) => (
          <li key={`${photo.image}-${i}`} className={cn("site-photo", !even && "mb-6 break-inside-avoid")}>
            <figure>
              <div className="frame overflow-hidden rounded-(--corner)"><Photo view={view} id={photo.image} first={main && i < 2} sizes="(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 90vw" className={cn(even && "aspect-4/5 object-cover")} /></div>
              {photo.caption.en && <figcaption className="mt-2.5 text-soft" {...inLang(view.lang, photo.caption)} />}
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ModelFacts({ view, model: m, className }: { view: View; model: PublicModel; className?: string }) {
  if (!m.measurements) return null;
  return (
    <dl className={cn("mt-2 grid gap-1 font-sans text-[15px] leading-snug font-normal tracking-normal text-soft", className)}>
      {measurementFacts(m.measurements, view.lang).map(([name, value]) => <div key={name} className="flex flex-wrap gap-x-2"><dt>{name}</dt><dd className="text-ink">{value}</dd></div>)}
    </dl>
  );
}

const spans: Record<number, string> = { 1: "lg:col-span-5", 2: "lg:col-span-6", 3: "lg:col-span-4", 4: "lg:col-span-3" };

function ModelCard({ view, model: m, row, className }: { view: View; model: PublicModel; row: number; className?: string }) {
  const src = m.photo && modelPhotoPath(view.site.handle, m.photo);
  const second = m.photos[1] && modelPhotoPath(view.site.handle, m.photos[1]);
  const sizes = `(min-width: 1024px) ${Math.round(92 / Math.max(row, 2))}vw, 46vw`;
  return (
    <li className={cn("model-card relative", spans[row], className)}>
      <div className="frame aspect-4/5 overflow-hidden rounded-(--corner) bg-card">
        {src && <img src={src} srcSet={`${src}-s 480w, ${src} 1400w`} sizes={sizes} alt={siteWords[view.lang].photo.replace("{name}", () => m.name)} loading="lazy" decoding="async" />}
        {second && <img src={second} srcSet={`${second}-s 480w, ${second} 1400w`} sizes={sizes} alt="" loading="lazy" decoding="async" className="second" />}
      </div>
      <h3 className="mt-3 text-[clamp(20px,2vw,28px)] leading-tight break-words">{m.photos.length ? <a href={modelHref(view, m)} className="cover underline-offset-4">{m.name}</a> : m.name}</h3>
      {/* Their own page has the measurements, so the card stays short. */}
      {!m.photos.length && <ModelFacts view={view} model={m} />}
    </li>
  );
}

function shownModels(view: View, s: SectionOf<"models">) {
  const list = s.show === "all" ? view.models : view.models.filter((m) => (s.show === "board" ? m.board === s.board : s.models.includes(m.id)));
  return s.limit ? list.slice(0, s.limit) : list;
}

/** Plain links, so choosing a board works without JavaScript and can be shared. */
function Boards({ view, section, boards, now }: { view: View; section: string; boards: string[]; now: string }) {
  const words = siteWords[view.lang];
  const to = (board: string) => `${pagePath(view.site.handle, view.slug, view.lang)}${view.preview}${board && `${view.preview ? "&" : "?"}board=${encodeURIComponent(board)}`}#s-${section}`;
  return (
    <nav aria-label={words.boards}>
      <ul className="flex flex-wrap gap-x-7 gap-y-1">
        {["", ...boards].map((board) => <li key={board}><a href={to(board)} aria-current={board === now ? "true" : undefined} className="flex min-h-11 items-center text-[18px] font-semibold underline-offset-[6px] hover:underline aria-[current]:underline">{board || words.everyone}</a></li>)}
      </ul>
    </nav>
  );
}

/** A plain form, so it works without JavaScript. It keeps the board and the preview that are on. */
function Finder({ view, section, board }: { view: View; section: string; board: string }) {
  const words = siteWords[view.lang];
  const kept = [...new URLSearchParams(view.preview), ...(board ? [["board", board]] : [])];
  return (
    <form role="search" action={`${pagePath(view.site.handle, view.slug, view.lang)}#s-${section}`} className="flex flex-wrap items-end gap-3">
      {kept.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <label className="block w-full max-w-[340px] font-semibold">{words.find}<input type="search" name="find" defaultValue={view.wanted.find} maxLength={80} className="mt-2 block min-h-13 w-full rounded-[min(var(--corner),14px)] border-2 border-ink bg-page px-4 py-3 text-[17px] font-normal text-ink" /></label>
      <button type="submit" className="min-h-13 rounded-[min(var(--corner),14px)] border-2 border-ink bg-ink px-6 font-semibold text-page">{words.findNow}</button>
    </form>
  );
}

function Models({ view, section: s, main }: Props<"models">) {
  const all = shownModels(view, s);
  if (!all.length) return null;
  const boards = [...new Set(all.map((m) => m.board).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  // An address with a board that is gone shows everyone.
  const board = boards.length > 1 && boards.includes(view.wanted.board) ? view.wanted.board : "";
  const { find } = view.wanted;
  const onBoard = all.filter((m) => !board || m.board === board);
  // The choices come from the whole list, so they stay the same whichever board is open.
  const offered = s.filters ? choices(all) : null;
  const findable = all.length >= FINDABLE;
  const kept = offered && matching(all, view.wanted);
  const models = kept ? onBoard.filter((m) => kept.includes(m)) : onBoard.filter((m) => !findable || !find || nameHas(m.name, find));
  const { hair, eyes, from, to } = view.wanted;
  const byName = find && !hair && !eyes && from === null && to === null;
  const filtering = offered && (offered.name || offered.heights.length + offered.hair.length + offered.eyes.length > 0);
  const rows = cardRows(models.length).flatMap((row) => Array<number>(row).fill(row));
  return (
    <section id={`s-${s.id}`} className={cn(space, "scroll-mt-4")}>
      <div className="settle mb-10 grid gap-6">
        <Heading main={main} {...inLang(view.lang, s.heading)} />
        <Words view={view} text={s.intro} className={lead} />
        {boards.length > 1 && <Boards view={view} section={s.id} boards={boards} now={board} />}
        {filtering ? <Filters view={view} section={s.id} board={board} offered={offered} count={models.length} /> : findable && <Finder view={view} section={s.id} board={board} />}
      </div>
      {!models.length && <p role="status" className={lead}>{filtering && !byName ? siteWords[view.lang].nobodyFits : siteWords[view.lang].nobody} <a href={`${pagePath(view.site.handle, view.slug, view.lang)}${view.preview}#s-${s.id}`} className="font-semibold underline underline-offset-4">{siteWords[view.lang].showAll}</a></p>}
      {models.some((m) => m.photo) ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-12 lg:gap-y-14">{models.map((m, i) => <ModelCard key={m.id} view={view} model={m} row={rows[i]} className={i === 0 && models.length % 2 ? "max-lg:col-span-2" : undefined} />)}</ul>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-x-10 gap-y-5">
          {models.map((m) => <li key={m.id} className="site-heading font-display text-[clamp(34px,4vw,56px)] break-words">{m.name}<ModelFacts view={view} model={m} /></li>)}
        </ul>
      )}
      {s.button && <div className="mt-14 empty:hidden"><LinkButton view={view} button={s.button} /></div>}
    </section>
  );
}

function Facts({ view, section: s, main }: Props<"facts">) {
  return (
    <section className={cn(space, tones[s.tone])}>
      <Heading main={main} className="mb-9" {...inLang(view.lang, s.heading)} />
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-x-10 gap-y-9">
        {s.facts.map((f, i) => (
          <div key={i} className="settle flex flex-col-reverse justify-end gap-2">
            <dt {...inLang(view.lang, f.label)} />
            <dd className="site-heading font-display text-[clamp(34px,3.6vw,52px)] break-words" {...inLang(view.lang, f.value)} />
          </div>
        ))}
      </dl>
    </section>
  );
}

function Questions({ view, section: s, main }: Props<"questions">) {
  return (
    <section className={cn(space, "grid items-start gap-x-16 gap-y-8 lg:grid-cols-[2fr_3fr]")}>
      <Heading main={main} {...inLang(view.lang, s.heading)} />
      <div>
        {s.questions.map((q, i) => (
          <details key={i} className="fold border-b border-line">
            <summary className="flex min-h-16 items-center justify-between gap-6 py-4 text-[20px] leading-snug font-semibold"><span {...inLang(view.lang, q.q)} /><span aria-hidden className="text-[28px] leading-none font-normal">+</span></summary>
            <Words view={view} text={q.a} className="pb-7" />
          </details>
        ))}
      </div>
    </section>
  );
}

function Quotes({ view, section: s, main }: Props<"quotes">) {
  const one = s.quotes.length === 1;
  return (
    <section className={cn(space, tones[s.tone])}>
      <Heading main={main} className="mb-10" {...inLang(view.lang, s.heading)} />
      <ul className={cn("grid gap-x-14 gap-y-12", !one && "lg:grid-cols-2")}>
        {s.quotes.map((q, i) => (
          <li key={i} className={cn("settle", !one && s.quotes.length % 2 === 1 && i === 0 && "lg:col-span-2")}>
            <figure className="grid gap-5">
              <blockquote className={cn("whitespace-pre-line", one || (s.quotes.length % 2 === 1 && i === 0) ? "max-w-[32ch] text-[clamp(26px,3vw,44px)] leading-[1.2]" : "max-w-[46ch] text-[clamp(19px,1.7vw,24px)] leading-[1.45]")}><p className="max-w-none" {...inLang(view.lang, q.words)} /></blockquote>
              <figcaption><b className="font-semibold">{q.who}</b>{q.role.en && <span className="block" {...inLang(view.lang, q.role)} />}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Contact({ view, section: s, main }: Props<"contact">) {
  const { settings } = view.site.doc;
  const words = siteWords[view.lang];
  const mail = settings.email && <a href={`mailto:${settings.email}`} className="underline underline-offset-4">{settings.email}</a>;
  const phone = settings.phone && <a href={`tel:${settings.phone.replace(/[^\d+]/g, "")}`} className="underline underline-offset-4">{settings.phone}</a>;
  return (
    <section id="contact" className={cn(space, "grid items-start gap-x-16 gap-y-10 lg:grid-cols-2")}>
      <div className="grid gap-7">
        <Heading main={main} {...inLang(view.lang, s.heading)} />
        <Words view={view} text={s.intro} className={lead} />
        {(mail || phone) && <ul className="grid gap-2 text-[20px]">{[mail, phone].filter(Boolean).map((line, i) => <li key={i} className="break-words">{line}</li>)}</ul>}
      </div>
      <ContactForm
        action={`/api/m/${view.site.handle}/contact`} lang={view.lang} slug={view.page.slug} words={words} askCompany={s.askCompany} askDay={s.askDay}
        thanks={(view.lang === "fr" && s.thanks.fr) || (view.lang === "en" && s.thanks.en) || words.thanks} privacy={words.privacy.replace("{name}", settings.name)} off={Boolean(view.preview)} sent={view.sent} about={view.about}
      />
    </section>
  );
}

function Action({ view, section: s, main }: Props<"action">) {
  return (
    <section className={cn(space, tones[s.tone])}>
      <div className="settle grid gap-7">
        <Heading main={main} {...inLang(view.lang, s.heading)} />
        <Words view={view} text={s.text} className={lead} />
        <LinkButton view={view} button={s.button} strong={s.tone === "strong"} />
      </div>
    </section>
  );
}

export function SiteSection({ view, section, main }: { view: View; section: Section; main: boolean }): ReactNode {
  switch (section.type) {
    case "opening": return <Opening view={view} section={section} main={main} />;
    case "text": return <TextSection view={view} section={section} main={main} />;
    case "photos": return <Photos view={view} section={section} main={main} />;
    case "models": return <Models view={view} section={section} main={main} />;
    case "facts": return <Facts view={view} section={section} main={main} />;
    case "questions": return <Questions view={view} section={section} main={main} />;
    case "quotes": return <Quotes view={view} section={section} main={main} />;
    case "contact": return <Contact view={view} section={section} main={main} />;
    case "action": return <Action view={view} section={section} main={main} />;
    case "statement": return <Statement view={view} section={section} main={main} />;
    case "split": return <Split view={view} section={section} main={main} />;
    case "services": return <Services view={view} section={section} main={main} />;
    case "steps": return <Steps view={view} section={section} main={main} />;
    case "team": return <Team view={view} section={section} main={main} />;
    case "clients": return <Clients view={view} section={section} main={main} />;
    case "hours": return <Hours view={view} section={section} main={main} />;
    case "news": return <NewsSection view={view} section={section} main={main} />;
    case "calls": return <CallsSection view={view} section={section} main={main} />;
  }
}
