"use client";

import { useEffect, useState } from "react";
import { slotByKey } from "@/lib/photos";
import { useLang, usePicks, useSite, useViewer } from "../providers";
import { Button, ButtonLink } from "../ui/button";
import { Icon } from "../ui/icon";
import { Section, SectionHead } from "./section";

/** The picked photos side by side, with a link that opens the same choice for someone else. */
export function Shortlist() {
  const { t } = useLang();
  const { photo, photoAlt } = useSite();
  const { picks, toggle, clear } = usePicks();
  const { show } = useViewer();
  const [copied, setCopied] = useState("");
  const any = picks.length > 0;

  // The section only exists once there are picks, so the browser can't scroll to a shared link's #shortlist by itself.
  useEffect(() => {
    if (any && location.hash === "#shortlist") document.getElementById("shortlist")?.scrollIntoView();
  }, [any]);

  if (!any) return null;

  const share = async () => {
    const link = `${location.origin}/demo?picks=${picks.join(",")}#shortlist`;
    const done = await navigator.clipboard.writeText(link).then(() => true, () => false);
    setCopied(done ? "Link copied" : "Copying is blocked here");
    setTimeout(() => setCopied(""), 2200);
  };

  return (
    <Section id="shortlist">
      <SectionHead title={t("Your shortlist")} note={t("Compare the photos you picked, or send them to your team.")} />
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {picks.map((key) => {
          const title = t(slotByKey(key)?.title ?? "");
          return (
            <li key={key} className="relative">
              <button type="button" onClick={() => show(key)} aria-label={t("Enlarge: {title}", { title })} className="block aspect-3/4 w-full cursor-zoom-in overflow-hidden rounded-[28px]">
                <img {...photo(key, "(max-width:640px) 44vw, 24vw")} alt={photoAlt(key)} loading="lazy" className="size-full object-cover" />
              </button>
              <button type="button" onClick={() => toggle(key)} aria-label={t("Remove {title}", { title })} className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-white text-plum transition-colors hover:bg-red"><Icon name="cross" /></button>
              <p className="mt-2 font-semibold">{title}</p>
            </li>
          );
        })}
      </ul>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink look="red" icon="calendar" href="#contact">{t("Book with these photos")}</ButtonLink>
        <Button look="quiet" icon="copy" onClick={share}><span aria-live="polite">{t(copied || "Copy a link to these")}</span></Button>
        <Button look="quiet" onClick={clear}>{t("Remove all")}</Button>
      </div>
    </Section>
  );
}
