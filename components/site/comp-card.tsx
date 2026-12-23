"use client";

import { useRef, useState } from "react";
import { sizeText } from "@/lib/format";
import { useLang, useSite } from "../providers";
import { Button } from "../ui/button";
import { Enter } from "../ui/motion";
import { Heading, Section } from "./section";

const facts = [["Height", "Height"], ["Chest", "Chest"], ["Waist", "Waist"], ["Hips", "Hips"], ["Clothing size", "Clothes"], ["Shoe size", "Shoes"], ["Eyes", "Eyes"], ["Hair", "Hair"]] as const;
const backPhotos = ["close-up", "look-1", "movement", "look-5"];
const face = "flip-face absolute inset-0 overflow-hidden rounded-[30px] shadow-[0_34px_60px_-28px_#000a]";

export function CompCard() {
  const { lang, t } = useLang();
  const { content, stats, thumb } = useSite();
  const [back, setBack] = useState(false);
  const card = useRef<HTMLButtonElement>(null);

  // Photos further down the page may not have loaded yet, and print doesn't wait for them.
  const savePdf = async () => {
    const images = [...(card.current?.querySelectorAll("img") ?? [])];
    for (const image of images) image.loading = "eager";
    await Promise.allSettled(images.map((image) => image.decode()));
    print();
  };

  return (
    <Section id="comp" className="grid items-center gap-x-[7vw] gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Enter>
        <button ref={card} type="button" aria-pressed={back} aria-label={t(back ? "Comp card, back. Turn it over." : "Comp card, front. Turn it over.")} onClick={() => setBack(!back)} className="flip mx-auto block aspect-5/7 w-full max-w-[430px] rounded-[30px] text-left">
          <span className="flip-inner relative block size-full">
            <span className={face}>
              <img src={thumb("hero")} alt="" loading="lazy" className="size-full object-cover object-[50%_20%]" />
              <strong className="absolute bottom-[22px] left-6 font-display text-[clamp(44px,5vw,78px)] leading-[.8] font-extrabold text-white [text-shadow:0_2px_18px_#2b1022b0]">
                {content.name.split(" ").map((word, i) => <span key={i} className="block">{word}</span>)}
              </strong>
            </span>
            <span className={`${face} flip-back grid grid-rows-[minmax(0,1fr)_auto] gap-3.5 bg-white p-3.5 text-plum`}>
              <span className="grid grid-cols-2 grid-rows-2 gap-2">
                {backPhotos.map((key) => <img key={key} src={thumb(key)} alt="" loading="lazy" className="size-full min-h-0 rounded-2xl object-cover object-[50%_20%]" />)}
              </span>
              <span className="grid grid-cols-2 gap-x-[18px] gap-y-[3px] px-2 pb-1.5 text-[15px] leading-[1.4]">
                {facts.map(([key, name]) => (
                  <span key={key} className="flex justify-between gap-2"><span className="text-[#6a5562]">{t(name)}</span>{sizeText(stats[key], "cm", lang)}</span>
                ))}
              </span>
            </span>
          </span>
        </button>
      </Enter>
      <div data-no-print className="grid justify-items-start gap-5">
        <Heading>{t("Comp card")}</Heading>
        <p>{t("The card I leave at castings. My best picture is on the front, with four more and my sizes on the back.")}</p>
        <div className="mt-1 flex flex-wrap gap-3">
          <Button look="red" onClick={() => setBack(!back)}>{t(back ? "Back to the front" : "Turn it over")}</Button>
          <Button look="quiet" onClick={savePdf}>{t("Save as PDF")}</Button>
        </div>
      </div>
    </Section>
  );
}
