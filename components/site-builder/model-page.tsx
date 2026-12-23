import { cn } from "@/lib/cn";
import type { PublicModel } from "@/lib/platform/site/public";
import { pagePath, photoRows } from "@/lib/platform/site/rules";
import { inLang, siteWords } from "@/lib/platform/site/words";
import { Heading, modelHref, modelPhotoPath, siteButton } from "./parts";
import { ModelFacts } from "./sections";
import type { View } from "./view";

type Picture = { id: string; n: number; width: number; height: number };

function ModelPicture({ view, model, photo, sizes, first }: { view: View; model: PublicModel; photo: Picture; sizes: string; first?: boolean }) {
  const src = modelPhotoPath(view.site.handle, photo.id);
  const words = siteWords[view.lang];
  const alt = (model.photos.length > 1 ? words.photoOf : words.photo).replace("{n}", String(photo.n)).replace("{name}", () => model.name);
  return (
    <img src={src} srcSet={`${src}-s ${Math.min(480, photo.width)}w, ${src} ${photo.width}w`} sizes={sizes} width={photo.width} height={photo.height} alt={alt}
      loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} decoding="async" className="block h-auto w-full bg-card" />
  );
}

/** Where to ask about a model: the page with the contact form, or the email address. */
function askHref({ site, lang, preview }: View, model: PublicModel) {
  const page = site.doc.pages.find((p) => p.sections.some((s) => s.type === "contact"));
  if (page) return `${pagePath(site.handle, page.slug, lang)}${preview ? `${preview}&` : "?"}about=${model.id}#contact`;
  return site.doc.settings.email ? `mailto:${site.doc.settings.email}` : null;
}

function Beside({ view, model, label, next }: { view: View; model: PublicModel; label: string; next?: boolean }) {
  const src = modelPhotoPath(view.site.handle, model.photos[0]);
  return (
    <li className={cn("model-card relative flex items-end gap-4 sm:gap-7", next && "col-start-2 flex-row-reverse text-right")}>
      <div className="frame aspect-4/5 w-[42%] max-w-60 flex-none overflow-hidden rounded-(--corner) bg-card">
        <img src={src} srcSet={`${src}-s 480w, ${src} 1400w`} sizes="(min-width: 640px) 240px, 20vw" alt="" loading="lazy" decoding="async" />
      </div>
      <a href={modelHref(view, model)} rel={next ? "next" : "prev"} className="cover grid gap-1.5 underline-offset-4">
        <span className="text-soft">{label}</span>
        <span className="site-heading font-display text-[clamp(20px,3.4vw,48px)] break-words">{model.name}</span>
      </a>
    </li>
  );
}

/** One model's own page: their name, measurements if chosen, and every portfolio photo. */
export function ModelPage({ view, model }: { view: View; model: PublicModel }) {
  const words = siteWords[view.lang];
  const [cover, ...rest] = model.photos.map((id, i): Picture => ({ id, n: i + 1, ...(view.sizes.get(id) ?? { width: 1000, height: 1250 }) }));
  const ask = askHref(view, model);
  const others = view.models.filter((m) => m.photos.length);
  const at = others.findIndex((m) => m.id === model.id);
  const next = others[(at + 1) % others.length];
  const before = others[(at - 1 + others.length) % others.length];
  return (
    <>
      <section className="wide-gutter grid gap-x-14 gap-y-8 pt-6 pb-[clamp(40px,6vw,88px)] lg:grid-cols-[4fr_8fr]">
        <Heading main className="arrive lg:col-span-2">{model.name}</Heading>
        <div className="grid content-start gap-8 self-start max-lg:order-last lg:sticky lg:top-8">
          <ModelFacts view={view} model={model} className="mt-0 gap-2.5 text-[18px]" />
          {view.words?.bio_en && <p className="max-w-[60ch] text-[18px] leading-[1.6] whitespace-pre-line" {...inLang(view.lang, { en: view.words.bio_en, fr: view.words.bio_fr })} />}
          {view.words?.instagram && <a href={`https://www.instagram.com/${view.words.instagram}/`} className="justify-self-start text-[18px] font-semibold underline underline-offset-4">Instagram</a>}
          {ask && <a href={ask} className={cn(siteButton(), "justify-self-start")}>{words.ask.replace("{name}", () => model.name)}</a>}
        </div>
        <div className={cn("model-cover overflow-hidden rounded-(--corner)", cover.width <= cover.height && "lg:w-[min(100%,82svh)] lg:justify-self-end")}><ModelPicture view={view} model={model} photo={cover} first sizes="(min-width: 1024px) 60vw, 90vw" /></div>
      </section>
      {rest.length > 0 && (
        <section className="wide-gutter grid gap-[clamp(20px,5vw,88px)] pb-[clamp(56px,8vw,120px)]">
          {photoRows(rest).map((row, i) => {
            const flip = i % 2 === 1;
            if (row.length === 1) {
              const [photo] = row;
              const wide = photo.width > photo.height;
              return <div key={photo.id} className={cn("site-photo", !wide && "w-[86%] sm:w-3/5 lg:w-1/2", !wide && !flip && "ml-auto")}><div className="frame overflow-hidden rounded-(--corner)"><ModelPicture view={view} model={model} photo={photo} sizes={wide ? "90vw" : "(min-width: 1024px) 45vw, 80vw"} /></div></div>;
            }
            return (
              <div key={row[0].id} className={cn("grid grid-cols-1 gap-[clamp(20px,5vw,88px)] sm:items-end", flip ? "sm:grid-cols-[4fr_7fr]" : "sm:grid-cols-[7fr_4fr]")}>
                {row.map((photo, j) => {
                  const small = (j === 1) !== flip;
                  return <div key={photo.id} className={cn("site-photo", small && "max-sm:w-3/5", small && !flip && "max-sm:ml-auto")}><div className="frame overflow-hidden rounded-(--corner)"><ModelPicture view={view} model={model} photo={photo} sizes={small ? "(min-width: 640px) 32vw, 55vw" : "(min-width: 640px) 56vw, 90vw"} /></div></div>;
                })}
              </div>
            );
          })}
        </section>
      )}
      {view.words && view.words.credits.length > 0 && (
        <section className="wide-gutter grid gap-x-14 gap-y-8 pb-[clamp(56px,8vw,120px)] lg:grid-cols-[4fr_8fr]">
          <h2 className="site-heading font-display text-[clamp(28px,3.4vw,48px)]">{words.work}</h2>
          <ul>
            {view.words.credits.map((credit, i) => <li key={i} className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-t border-line py-4 text-[18px]"><span className="w-12 flex-none text-soft tabular-nums">{credit.year}</span><b className="font-semibold break-words">{credit.title}</b>{credit.client && <span className="break-words text-soft">{credit.client}</span>}</li>)}
          </ul>
        </section>
      )}
      {others.length > 1 && (
        <nav aria-label={words.more} className="wide-gutter border-t border-line py-[clamp(36px,5vw,72px)]">
          {/* With only two models, the one before is also the one after. */}
          <ul className="grid grid-cols-2 gap-x-5">{others.length > 2 && <Beside view={view} model={before} label={words.before} />}<Beside view={view} model={next} label={words.next} next /></ul>
        </nav>
      )}
    </>
  );
}
