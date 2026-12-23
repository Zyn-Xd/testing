"use client";

import { useLang, useSite } from "../providers";
import { Enter } from "../ui/motion";
import { Heading, Section, twoColumns } from "./section";

export function Questions() {
  const { t, say } = useLang();
  const { content } = useSite();
  if (!content.faq.length) return null;
  return (
    <Section id="faq" className={twoColumns}>
      <div>
        <Heading>{t("Questions")}</Heading>
        <p className="mt-4 text-soft">{t("Something else? Add it to your booking request.")}</p>
      </div>
      <div className="grid content-start gap-3">
        {content.faq.map((item, i) => (
          <Enter as="details" key={i} order={i} open={i === 0} className="fold group rounded-3xl border-2 border-line transition-colors open:bg-[light-dark(#f8f0f4,#25141f)]">
            <summary className="flex items-center justify-between gap-5 rounded-3xl px-6 py-5 font-display text-[clamp(24px,2.6vw,30px)] leading-[1.05] font-extrabold">
              {say(item.q)}
              <span aria-hidden className="relative size-[18px] flex-none transition-[rotate] duration-350 group-open:rotate-135 before:absolute before:inset-x-0 before:top-[7.5px] before:h-[3px] before:bg-current after:absolute after:inset-y-0 after:left-[7.5px] after:w-[3px] after:bg-current" />
            </summary>
            <p className="px-6 pb-[22px] whitespace-pre-line">{say(item.a)}</p>
          </Enter>
        ))}
      </div>
    </Section>
  );
}
