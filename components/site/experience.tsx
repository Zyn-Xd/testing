"use client";

import Link from "next/link";
import { shootSlugs } from "@/lib/format";
import { useLang, useSite } from "../providers";
import { Icon } from "../ui/icon";
import { Enter } from "../ui/motion";
import { Section, SectionHead } from "./section";

export function Experience() {
  const { t, say } = useLang();
  const { content } = useSite();
  const slugs = shootSlugs(content.jobs);
  if (!content.jobs.length) return null;
  return (
    <Section id="exp" tone="sky">
      <SectionHead title={t("Experience")} note={t("Shoots, shows and training, newest first. Open one to see the pictures.")} />
      <ol className="border-t border-line">
        {content.jobs.map((shoot, i) => (
          <Enter as="li" key={slugs[i]} kind="side" order={i} className="group relative grid items-baseline gap-x-5 gap-y-1 border-b border-line py-5 transition-all duration-350 hover:rounded-[18px] hover:bg-white/45 hover:pl-5 sm:grid-cols-[90px_minmax(0,1fr)_minmax(0,1fr)]">
            <span>{shoot.year}</span>
            <h3><Link href={`/shoots/${slugs[i]}`} className="after:absolute after:inset-0 after:rounded-[18px]">{say(shoot.title)}</Link></h3>
            <span className="flex items-center justify-between gap-3 text-soft">{say(shoot.short)}<Icon name="right" className="transition-transform group-hover:translate-x-1.5" /></span>
          </Enter>
        ))}
      </ol>
    </Section>
  );
}
