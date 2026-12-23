"use client";

import { jobTypes } from "@/lib/photos";
import { cn } from "@/lib/cn";
import { useLang, useSite } from "../providers";
import { Icon } from "../ui/icon";
import { Enter } from "../ui/motion";
import { useBooking } from "./booking-state";
import { Heading, Section, twoColumns } from "./section";

export function About() {
  const { t, say } = useLang();
  const { content, photo, photoAlt } = useSite();
  return (
    <Section id="about" tone="plum" className={cn(twoColumns, "items-center")}>
      <Enter kind="wipe" className="aspect-square overflow-hidden rounded-[28px]">
        <img {...photo("about", "(max-width:900px) 92vw, 40vw")} alt={photoAlt("about")} loading="lazy" className="size-full object-cover" />
      </Enter>
      <div className="grid gap-5 text-xl">
        <Heading>{t("About me")}</Heading>
        <p className="whitespace-pre-line">{say(content.about)}</p>
        <p><Icon name="pin" /> {t("Based in {city}.", { city: t(content.city) })} {say(content.languages)}</p>
      </div>
    </Section>
  );
}

export function WorkKinds() {
  const { t } = useLang();
  const { photo, photoAlt } = useSite();
  const { startWith } = useBooking();
  return (
    <Section id="kinds" className="grid items-center gap-x-[7vw] gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <Enter kind="wipe" className="aspect-4/5 overflow-hidden rounded-[28px]">
        <img {...photo("runway", "(max-width:900px) 92vw, 40vw")} alt={photoAlt("runway")} loading="lazy" className="size-full origin-[52%_72%] scale-170 object-cover" />
      </Enter>
      <div>
        <Heading>{t("Work I’d like to do")}</Heading>
        <p className="mt-4 mb-[30px] text-soft">{t("Choose one to start a booking.")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {jobTypes.filter((j) => j.text).map(({ type, icon, text }, i) => (
            <button key={type} type="button" onClick={() => startWith({ job: type })} className="group flex h-full w-full flex-col rounded-[26px] border-2 border-line p-6 text-left transition duration-300 hover:-translate-y-1.5 hover:border-red hover:bg-red hover:text-plum">
              <Enter as="span" kind="pop" order={i} className="mb-3.5 block w-fit text-[30px] text-[light-dark(#b92a14,#ff8d78)] group-hover:text-plum"><Icon name={icon} /></Enter>
              <h3>{t(type)}</h3>
              <p className="mt-2 text-soft group-hover:text-plum">{t(text ?? "")}</p>
              <span className="mt-auto flex items-center gap-2 pt-[18px] font-semibold">{t("Book this")}<Icon name="right" className="transition-transform duration-350 ease-spring group-hover:translate-x-1.5" /></span>
            </button>
          ))}
        </div>
      </div>
    </Section>
  );
}
