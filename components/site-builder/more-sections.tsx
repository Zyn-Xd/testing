import { cn } from "@/lib/cn";
import { dayName } from "@/lib/format";
import { pagePath } from "@/lib/platform/site/rules";
import { inLang, siteWords } from "@/lib/platform/site/words";
import type { Both } from "@/lib/types";
import { imagePath, Heading, lead, LinkButton, Photo, type SectionProps as Props, space, tones, Words } from "./parts";
import type { View } from "./view";

/** The heading and introduction most sections open with. */
const Top = ({ view, main, heading, intro }: { view: View; main: boolean; heading: Both; intro?: Both }) =>
  heading.en || intro?.en ? (
    <div className="settle mb-[clamp(32px,4vw,60px)] grid gap-6">
      <Heading main={main} {...inLang(view.lang, heading)} />
      {intro && <Words view={view} text={intro} className={lead} />}
    </div>
  ) : null;
const title = "site-heading font-display text-[clamp(26px,2.6vw,40px)] break-words";
const allLink = "mt-12 inline-flex min-h-11 items-center font-semibold underline underline-offset-4";

export function Statement({ view, section: s, main }: Props<"statement">) {
  const centre = s.align === "centre";
  return (
    <section className={cn(space, tones[s.tone])}>
      <div className={cn("settle grid gap-x-14 gap-y-8", centre ? "justify-items-center text-center" : s.heading.en && "lg:grid-cols-[2fr_5fr]")}>
        <Heading main={main} style={{ fontSize: "clamp(26px, 2.6vw, 40px)" }} {...inLang(view.lang, s.heading)} />
        <p className="site-heading max-w-[24ch] font-display text-(length:--h2) text-balance break-words whitespace-pre-line" {...inLang(view.lang, s.words)} />
      </div>
    </section>
  );
}

export function Split({ view, section: s, main }: Props<"split">) {
  return (
    <section className={cn("grid lg:grid-cols-2", tones[s.tone])}>
      <div className={cn("site-photo max-h-[86svh] overflow-hidden lg:max-h-none lg:min-h-[min(78svh,860px)]", s.side === "right" && "lg:order-last")}>
        <div className="frame h-full overflow-hidden lg:relative"><Photo view={view} id={s.image} first={main} sizes="(min-width: 1024px) 50vw, 100vw" className="h-full rounded-none object-cover lg:absolute lg:inset-0" /></div>
      </div>
      <div className={cn("grid content-center gap-7 px-[max(5vw,20px)] py-(--space-y,clamp(48px,7vw,110px))", s.side === "right" ? "lg:pr-16 lg:pl-[max(5vw,20px,calc(50vw-620px))]" : "lg:pr-[max(5vw,20px,calc(50vw-620px))] lg:pl-16")}>
        <Heading main={main} style={{ fontSize: "var(--h2)" }} {...inLang(view.lang, s.heading)} />
        <Words view={view} text={s.body} className="text-[clamp(17px,1.3vw,20px)] leading-[1.6]" />
        <LinkButton view={view} button={s.button} strong={s.tone === "strong"} />
      </div>
    </section>
  );
}

export function Services({ view, section: s, main }: Props<"services">) {
  if (s.layout === "cards") {
    return (
      <section className={space}>
        <Top view={view} main={main} heading={s.heading} intro={s.intro} />
        <ul className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
          {s.services.map((one, i) => (
            <li key={i} className="grid content-start gap-3">
              {one.image && <div className="site-photo mb-2"><div className="frame aspect-4/5 overflow-hidden rounded-(--corner)"><Photo view={view} id={one.image} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" className="h-full object-cover" /></div></div>}
              <h3 className={title} {...inLang(view.lang, one.name)} />
              <Words view={view} text={one.text} />
            </li>
          ))}
        </ul>
      </section>
    );
  }
  return (
    <section className={space}>
      <Top view={view} main={main} heading={s.heading} intro={s.intro} />
      <ul>
        {s.services.map((one, i) => (
          <li key={i} className="grid items-start gap-x-14 gap-y-4 border-t border-line py-[clamp(24px,3vw,44px)] last:border-b lg:grid-cols-[5fr_5fr_2fr]">
            <h3 className={title} {...inLang(view.lang, one.name)} />
            <Words view={view} text={one.text} className="text-[18px] leading-[1.55]" />
            {one.image && <Photo view={view} id={one.image} sizes="(min-width: 1024px) 16vw, 50vw" className="aspect-square w-[min(100%,220px)]! object-cover lg:justify-self-end" />}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** In order, and read out as a numbered list. The order is clear from their place, so no figures are drawn. */
export function Steps({ view, section: s, main }: Props<"steps">) {
  return (
    <section className={cn(space, tones[s.tone])}>
      <Top view={view} main={main} heading={s.heading} intro={s.intro} />
      <ol className="grid list-none gap-x-10 gap-y-9 lg:grid-cols-[repeat(auto-fit,minmax(230px,1fr))]">
        {s.steps.map((step, i) => (
          <li key={i} className="settle grid content-start gap-3 border-t-2 border-current pt-5">
            <h3 className={title} {...inLang(view.lang, step.name)} />
            <Words view={view} text={step.text} />
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Team({ view, section: s, main }: Props<"team">) {
  const photos = s.people.some((one) => view.images.has(one.image));
  return (
    <section className={space}>
      <Top view={view} main={main} heading={s.heading} intro={s.intro} />
      <ul className={photos ? "grid grid-cols-2 gap-x-4 gap-y-12 lg:grid-cols-4 lg:gap-x-6" : "grid gap-x-14 gap-y-10 sm:grid-cols-2 lg:grid-cols-3"}>
        {s.people.map((one, i) => (
          <li key={i} className="grid content-start gap-1">
            {/* Someone without a photo keeps the same space, so names stay in line. */}
            {photos && <div className="mb-3 aspect-4/5 overflow-hidden rounded-(--corner) bg-card">{one.image && <Photo view={view} id={one.image} sizes="(min-width: 1024px) 22vw, 46vw" className="h-full object-cover" />}</div>}
            <h3 className="text-[clamp(20px,1.8vw,26px)] leading-tight break-words">{one.name}</h3>
            {one.role.en && <p className="text-soft" {...inLang(view.lang, one.role)} />}
            <Words view={view} text={one.text} className="mt-2" />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Clients({ view, section: s, main }: Props<"clients">) {
  const logos = s.clients.some((one) => view.images.has(one.image));
  return (
    <section className={cn(space, tones[s.tone])}>
      <Top view={view} main={main} heading={s.heading} intro={s.intro} />
      {logos ? (
        // Logos keep white behind them, because most are drawn for a white page.
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {s.clients.map((one, i) => {
            const image = view.images.get(one.image);
            return (
              <li key={i} className="grid h-32 place-items-center rounded-(--corner) bg-white p-5 text-center text-[19px] leading-tight font-semibold text-black">
                {image ? <img src={imagePath(view.site.handle, image.id, "small")} alt={one.name} width={image.width} height={image.height} loading="lazy" decoding="async" className="h-20 w-full object-contain" /> : one.name}
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="grid gap-x-10 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">{s.clients.map((one, i) => <li key={i} className={title}>{one.name}</li>)}</ul>
      )}
    </section>
  );
}

export function Hours({ view, section: s, main }: Props<"hours">) {
  const words = siteWords[view.lang];
  const label = "mb-3 font-sans text-[17px] leading-normal font-semibold tracking-normal";
  return (
    <section className={cn(space, tones[s.tone])}>
      <Top view={view} main={main} heading={s.heading} />
      <div className="grid items-start gap-x-16 gap-y-10 lg:grid-cols-2">
        {s.address.en && <div><h3 className={label}>{words.address}</h3><address className="text-[clamp(22px,2.2vw,32px)] leading-[1.3] break-words whitespace-pre-line not-italic" {...inLang(view.lang, s.address)} /></div>}
        {s.days.length > 0 && (
          <div>
            <h3 className={label}>{words.hours}</h3>
            <dl>{s.days.map((day, i) => <div key={i} className="flex flex-wrap justify-between gap-x-8 border-t border-current/25 py-3 text-[18px]"><dt {...inLang(view.lang, day.name)} /><dd className="font-semibold tabular-nums" {...inLang(view.lang, day.hours)} /></div>)}</dl>
          </div>
        )}
      </div>
      <Words view={view} text={s.note} className="mt-8" />
    </section>
  );
}

/** The newest news. A section with nothing to show isn’t there, unless its heading is the page’s own. */
export function NewsSection({ view, section: s, main }: Props<"news">) {
  const words = siteWords[view.lang];
  const posts = view.posts.slice(0, s.count);
  if (!posts.length && !main) return null;
  const to = (slug = "") => pagePath(view.site.handle, `news${slug && `/${slug}`}`, view.lang) + view.preview;
  return (
    <section className={space}>
      <Top view={view} main={main} heading={s.heading} intro={s.intro} />
      {!posts.length && <p className={lead}>{words.noNews}</p>}
      <ul className="grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <li key={post.id} className="model-card relative grid content-start gap-3">
            {post.image && <div className="frame aspect-3/2 overflow-hidden rounded-(--corner) bg-card"><Photo view={view} id={post.image} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" className="h-full object-cover" /></div>}
            <time dateTime={post.publishOn} className="text-soft">{dayName(post.publishOn, view.lang)}</time>
            <h3 className={title}><a href={to(post.slug)} className="cover underline-offset-4" {...inLang(view.lang, post.title)} /></h3>
            {post.summary.en && <p {...inLang(view.lang, post.summary)} />}
          </li>
        ))}
      </ul>
      {posts.length > 0 && <a href={to()} className={allLink}>{words.allNews}</a>}
    </section>
  );
}

/** Roles people can apply for now, each leading to its own form. */
export function CallsSection({ view, section: s, main }: Props<"calls">) {
  const words = siteWords[view.lang];
  const calls = view.roles.slice(0, s.count);
  if (!calls.length && !main) return null;
  const { handle } = view.site;
  return (
    <section className={space}>
      <Top view={view} main={main} heading={s.heading} intro={s.intro} />
      {!calls.length && <p className={lead}>{words.noCalls}</p>}
      <ul>
        {calls.map((call) => (
          <li key={call.role_id} className="grid items-start gap-x-14 gap-y-3 border-t border-line py-7 last:border-b lg:grid-cols-[5fr_4fr_auto]">
            <h3 className={title} {...inLang(view.lang, { en: call.title_en, fr: call.title_fr })} />
            <p className="text-soft">{[call.location, `${words.closes} ${dayName(call.closes_on, view.lang)}`].filter(Boolean).join(", ")}</p>
            <a href={`${pagePath(handle, "apply", view.lang)}${view.preview ? `${view.preview}&` : "?"}role=${call.role_id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{words.applyNow}<span className="sr-only">{`: ${(view.lang === "fr" && call.title_fr) || call.title_en}`}</span></a>
          </li>
        ))}
      </ul>
      {view.roles.length > calls.length && <a href={pagePath(handle, "castings", view.lang) + view.preview} className={allLink}>{words.allCalls}</a>}
    </section>
  );
}
