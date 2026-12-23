"use client";

import Link from "next/link";
import { shootSlugs } from "@/lib/format";
import { slotByKey } from "@/lib/photos";
import type { Shoot } from "@/lib/types";
import { useLang, useSite, useViewer } from "../providers";
import { ButtonLink } from "../ui/button";
import { Icon } from "../ui/icon";

export function ShootPage({ shoot, next }: { shoot: Shoot; next?: Shoot }) {
  const { t, say } = useLang();
  const { content, photo, photoAlt } = useSite();
  const { show } = useViewer();
  const slugs = shootSlugs(content.jobs);
  const facts = [["Year", shoot.year], ["Type of work", t(shoot.type)], ["Place", t(shoot.place)], ["Looks", shoot.looks]].filter(([, value]) => value);
  return (
    <main className="gutter mx-auto w-full max-w-[1360px] pb-20">
      <nav aria-label={t("Main")} className="flex flex-wrap items-center justify-between gap-3 py-4 font-semibold">
        <Link href="/demo#exp" className="inline-flex min-h-11 items-center gap-2.5 hover:underline"><Icon name="left" />{t("Back to the site")}</Link>
        <span>{content.name}</span>
      </nav>
      <h1 className="max-w-[9em] animate-rise pt-8 text-[clamp(52px,8vw,112px)]">{say(shoot.title)}</h1>
      <div className="mt-7 mb-11 grid items-start gap-x-[6vw] gap-y-7 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <p className="text-[21px] whitespace-pre-line">{say(shoot.story)}</p>
        <dl>
          {facts.map(([name, value]) => (
            <div key={name} className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-line py-3">
              <dt className="font-semibold">{t(name)}</dt>
              <dd className="font-display text-[26px] leading-none font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="gap-[18px] sm:columns-2">
        {shoot.photos.map((key, i) => (
          <button key={key} type="button" style={{ animationDelay: `${120 + i * 90}ms` }} onClick={() => show(key)} aria-label={t("Enlarge: {title}", { title: t(slotByKey(key)?.title ?? "") })} className="mb-[18px] block w-full animate-rise cursor-zoom-in break-inside-avoid overflow-hidden rounded-[28px]">
            <img {...photo(key, "(max-width:640px) 92vw, 46vw")} alt={photoAlt(key)} className="h-auto w-full" />
          </button>
        ))}
      </div>
      <div className="mt-9 flex flex-wrap gap-3">
        <ButtonLink look="red" icon="calendar" href={`/demo?job=${encodeURIComponent(shoot.type)}#contact`}>{t("Book a job like this")}</ButtonLink>
        {next && <ButtonLink look="quiet" iconAfter="right" href={`/shoots/${slugs[content.jobs.indexOf(next)]}`}>{t("Next shoot")}</ButtonLink>}
      </div>
    </main>
  );
}
