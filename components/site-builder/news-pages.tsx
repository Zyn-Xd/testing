import { dayName } from "@/lib/format";
import type { Post, PostLine } from "@/lib/platform/site/posts";
import { pagePath } from "@/lib/platform/site/rules";
import { inLang, siteWords } from "@/lib/platform/site/words";
import { Heading, Photo } from "./parts";
import type { View } from "./view";

const newsPath = (view: View, slug = "") => pagePath(view.site.handle, `news${slug && `/${slug}`}`, view.lang) + view.preview;
const Day = ({ view, day }: { view: View; day: string }) => <time dateTime={day} className="text-soft">{dayName(day, view.lang)}</time>;

/** Everything that is out, newest first. */
export function NewsList({ view, posts, page, more }: { view: View; posts: PostLine[]; page: number; more: boolean }) {
  const words = siteWords[view.lang];
  const at = (n: number) => `${newsPath(view)}${view.preview ? "&" : "?"}page=${n}`;
  return (
    <section className="wide-gutter py-[clamp(48px,7vw,104px)]">
      <Heading main>{words.news}</Heading>
      {posts.length === 0 && <p className="mt-6 text-[21px]">{words.noNews}</p>}
      <ul className="mt-[clamp(32px,5vw,72px)] grid gap-x-10 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post, i) => (
          <li key={post.id} className="model-card relative grid content-start gap-3">
            {post.image && <div className="frame aspect-3/2 overflow-hidden rounded-(--corner) bg-card"><Photo view={view} id={post.image} first={i < 2} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" className="h-full object-cover" /></div>}
            <Day view={view} day={post.publishOn} />
            <h2 className="site-heading font-display text-[clamp(24px,2.2vw,34px)] break-words"><a href={newsPath(view, post.slug)} className="cover underline-offset-4" {...inLang(view.lang, post.title)} /></h2>
            {post.summary.en && <p {...inLang(view.lang, post.summary)} />}
          </li>
        ))}
      </ul>
      {(page > 1 || more) && <nav aria-label={words.news} className="mt-14 flex gap-8 font-semibold">{page > 1 && <a href={at(page - 1)} rel="prev" className="flex min-h-11 items-center underline underline-offset-4">{words.newer}</a>}{more && <a href={at(page + 1)} rel="next" className="flex min-h-11 items-center underline underline-offset-4">{words.older}</a>}</nav>}
    </section>
  );
}

export function NewsPost({ view, post }: { view: View; post: Post }) {
  const words = siteWords[view.lang];
  const { children, ...language } = inLang(view.lang, post.body);
  return (
    <article className="wide-gutter py-[clamp(48px,7vw,104px)]">
      <div className="arrive mb-10 grid gap-4">
        <Day view={view} day={post.publishOn} />
        <Heading main {...inLang(view.lang, post.title)} />
      </div>
      {post.image && <Photo view={view} id={post.image} first sizes="(min-width: 1200px) 1100px, 92vw" className="mb-12 max-h-[86svh] w-auto max-w-full" />}
      <div {...language} className="grid max-w-[66ch] gap-[1em] text-[clamp(18px,1.3vw,21px)] leading-[1.6]">{children.split(/\n\s*\n/).map((part, i) => <p key={i} className="whitespace-pre-line">{part}</p>)}</div>
      <p className="mt-14"><a href={newsPath(view)} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{words.allNews}</a></p>
    </article>
  );
}
