import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { measurementFacts } from "@/lib/platform/models/facts";
import type { PublicModel } from "@/lib/platform/site/public";
import type { Section, SectionOf, SectionType, Tone } from "@/lib/platform/site/types";
import { inLang, siteWords } from "@/lib/platform/site/words";
import type { Both } from "@/lib/types";
import { ContactForm } from "./contact-form";
import { Heading, LinkButton, modelPhotoPath, Photo } from "./parts";
import type { View } from "./view";

type Props<T extends SectionType> = { view: View; section: SectionOf<T>; main: boolean };
const space = "wide-gutter py-[clamp(56px,8vw,120px)]";
const tones: Record<Tone, string> = { plain: "", tinted: "bg-card", strong: "bg-(--accent) text-(--on-accent)" };

/** Blank lines in the text start a new paragraph. */
function Words({ view, text, className }: { view: View; text: Both; className?: string }) {
  const { children, lang } = { lang: undefined, ...inLang(view.lang, text) };
  if (!children) return null;
  return <div lang={lang} className={cn("grid gap-[1em]", className)}>{children.split(/\n\s*\n/).map((part, i) => <p key={i} className="whitespace-pre-line">{part}</p>)}</div>;
}
const lead = "text-[clamp(19px,1.7vw,24px)] leading-[1.45]";

function Opening({ view, section: s, main }: Props<"opening">) {
  const words = (
    <div className="grid content-end gap-7">
      <Heading main={main} {...inLang(view.lang, s.heading)} />
      <Words view={view} text={s.text} className={cn(lead, "max-w-[40ch]")} />
      <LinkButton view={view} button={s.button} />
    </div>
  );
  if (s.layout === "beside" && s.image) {
    return (
      <section className="grid lg:min-h-[calc(100svh-84px)] lg:grid-cols-[7fr_5fr]">
        <div className="wide-gutter grid py-12 lg:pr-12 lg:pb-16">{words}</div>
        <Photo view={view} id={s.image} first sizes="(min-width: 1024px) 42vw, 100vw" className="max-h-[80svh] rounded-none object-cover max-lg:order-first lg:h-full lg:max-h-none" />
      </section>
    );
  }
  if (s.layout === "wide" && s.image) {
    return (
      <section>
        <Photo view={view} id={s.image} first sizes="100vw" className="h-[clamp(300px,64svh,760px)] rounded-none object-cover" />
        <div className="wide-gutter pt-10 pb-[clamp(48px,7vw,104px)]">{words}</div>
      </section>
    );
  }
  return <section className="wide-gutter grid min-h-[min(72svh,820px)] py-14">{words}</section>;
}

function TextSection({ view, section: s, main }: Props<"text">) {
  return (
    <section className={cn(space, tones[s.tone])}>
      <div className={cn("grid items-start gap-x-16 gap-y-9", s.image && "lg:grid-cols-2")}>
        <div className={cn("grid gap-7", s.side === "left" && s.image && "lg:order-last")}>
          <Heading main={main} {...inLang(view.lang, s.heading)} />
          <Words view={view} text={s.body} className="text-[clamp(17px,1.3vw,20px)] leading-[1.6]" />
        </div>
        {s.image && <Photo view={view} id={s.image} first={main} sizes="(min-width: 1024px) 45vw, 90vw" />}
      </div>
    </section>
  );
}

function Photos({ view, section: s, main }: Props<"photos">) {
  const photos = s.photos.filter((p) => view.images.has(p.image));
  const even = s.layout === "even";
  return (
    <section className={space}>
      <Heading main={main} className="mb-9" {...inLang(view.lang, s.heading)} />
      <ul className={even ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-x-4 gap-y-8" : "columns-1 gap-4 sm:columns-2 lg:columns-3"}>
        {photos.map((photo, i) => (
          <li key={`${photo.image}-${i}`} className={cn(!even && "mb-6 break-inside-avoid")}>
            <figure>
              <Photo view={view} id={photo.image} first={main && i < 2} sizes="(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 90vw" className={cn(even && "aspect-4/5 object-cover")} />
              {photo.caption.en && <figcaption className="mt-2.5 text-soft" {...inLang(view.lang, photo.caption)} />}
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ModelFacts({ view, model: m }: { view: View; model: PublicModel }) {
  if (!m.measurements) return null;
  return (
    <dl className="mt-2 grid gap-1 font-sans text-[15px] leading-snug font-normal tracking-normal text-soft">
      {measurementFacts(m.measurements, view.lang).map(([name, value]) => <div key={name} className="flex flex-wrap gap-x-2"><dt>{name}</dt><dd className="text-ink">{value}</dd></div>)}
    </dl>
  );
}

function ModelCard({ view, model: m }: { view: View; model: PublicModel }) {
  const src = m.photo && modelPhotoPath(view.site.handle, m.photo);
  return (
    <li className="min-w-0">
      {src
        ? <img src={src} srcSet={`${src}-s 480w, ${src} 1400w`} sizes="(min-width: 1024px) 24vw, 46vw" alt={siteWords[view.lang].photo.replace("{name}", () => m.name)} loading="lazy" decoding="async" className="aspect-4/5 w-full rounded-(--corner) bg-card object-cover object-[50%_20%]" />
        : <div aria-hidden className="aspect-4/5 rounded-(--corner) bg-card" />}
      <h3 className="mt-3 text-[clamp(20px,2vw,28px)] leading-tight break-words">{m.name}</h3>
      <ModelFacts view={view} model={m} />
    </li>
  );
}

function Models({ view, section: s, main }: Props<"models">) {
  const models = s.show === "all" ? view.models : view.models.filter((m) => s.models.includes(m.id));
  if (!models.length) return null;
  return (
    <section className={space}>
      <div className="mb-10 grid gap-6">
        <Heading main={main} {...inLang(view.lang, s.heading)} />
        <Words view={view} text={s.intro} className={lead} />
      </div>
      {models.some((m) => m.photo) ? (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">{models.map((m) => <ModelCard key={m.id} view={view} model={m} />)}</ul>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-x-10 gap-y-5">
          {models.map((m) => <li key={m.id} className="site-heading font-display text-[clamp(34px,4vw,56px)] break-words">{m.name}<ModelFacts view={view} model={m} /></li>)}
        </ul>
      )}
    </section>
  );
}

function Facts({ view, section: s, main }: Props<"facts">) {
  return (
    <section className={cn(space, tones[s.tone])}>
      <Heading main={main} className="mb-9" {...inLang(view.lang, s.heading)} />
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-x-10 gap-y-9">
        {s.facts.map((f, i) => (
          <div key={i} className="flex flex-col-reverse justify-end gap-2">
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
        thanks={(view.lang === "fr" && s.thanks.fr) || (view.lang === "en" && s.thanks.en) || words.thanks} privacy={words.privacy.replace("{name}", settings.name)} off={Boolean(view.preview)} sent={view.sent}
      />
    </section>
  );
}

function Action({ view, section: s, main }: Props<"action">) {
  return (
    <section className={cn(space, tones[s.tone])}>
      <div className="grid gap-7">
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
    case "contact": return <Contact view={view} section={section} main={main} />;
    case "action": return <Action view={view} section={section} main={main} />;
  }
}
