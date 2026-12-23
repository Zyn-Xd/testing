"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { useLang, useSite } from "../providers";
import { ButtonLink } from "../ui/button";
import { calm, magnet } from "../ui/motion";

const links = [["Portfolio", "#work"], ["Digitals", "#digitals"], ["Dates", "#dates"], ["Contact", "#contact"]];
const wait = (ms: number): CSSProperties => ({ animationDelay: `${ms}ms` });

export function Hero() {
  const { lang, setLang, t, say } = useLang();
  const { content, stats, photo, photoAlt } = useSite();
  const image = useRef<HTMLImageElement>(null);
  const words = content.name.split(" ");
  // Long names get smaller letters so they never run off the page.
  const fit = Math.min(1, 7 / Math.max(...words.map((w) => w.length)));

  useEffect(() => {
    let frame = 0;
    const drift = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        if (image.current && scrollY < innerHeight * 1.2) image.current.style.translate = `0 ${scrollY * 0.18}px`;
      });
    };
    if (calm()) return;
    addEventListener("scroll", drift, { passive: true });
    return () => {
      removeEventListener("scroll", drift);
      cancelAnimationFrame(frame);
    };
  }, []);

  let letter = 0;
  return (
    <header id="top" className="gutter relative flex flex-col overflow-hidden rounded-b-[44px] bg-red text-plum sm:min-h-[min(820px,100svh)]">
      <img
        ref={image}
        {...photo("hero", "(max-width:640px) 100vw, 56vw")}
        alt={photoAlt("hero")}
        fetchPriority="high"
        className="hero-photo absolute right-0 bottom-0 h-[560px] w-full animate-zoom object-cover object-[50%_10%] sm:top-0 sm:h-full sm:w-[56%] sm:object-[50%_12%]"
      />
      <nav aria-label={t("Main")} className="relative z-2 mx-auto flex w-full max-w-[1240px] flex-wrap gap-x-[18px] py-3.5 font-semibold max-sm:text-base sm:gap-x-[26px]">
        {links.map(([text, href]) => (
          <a key={href} href={href} className="flex min-h-11 items-center hover:underline">{t(text)}</a>
        ))}
        <button type="button" lang={lang === "fr" ? "en" : "fr"} onClick={() => setLang(lang === "fr" ? "en" : "fr")} className="min-h-11 underline underline-offset-4">
          {lang === "fr" ? "English" : "Français"}
        </button>
      </nav>
      <div className="relative z-2 mx-auto flex w-full max-w-[1240px] flex-1 flex-col gap-[22px] pt-[18px] pb-[540px] sm:justify-center sm:pt-6 sm:pb-[72px]">
        <h1 aria-label={content.name} style={{ "--fit": fit } as CSSProperties} className="pb-[.08em] text-[calc(clamp(76px,25vw,120px)*var(--fit))] leading-[.8] sm:text-[calc(clamp(76px,14vw,184px)*var(--fit))]">
          {words.map((word, w) => (
            <span key={w} aria-hidden className="block whitespace-nowrap">
              {[...word].map((char, i) => (
                <span key={i} className="inline-block animate-letter" style={wait(120 + letter++ * 55)}>{char}</span>
              ))}
            </span>
          ))}
        </h1>
        <p className="max-w-[25ch] animate-rise text-xl leading-[1.4]" style={wait(560)}>
          {t("Model, {age}, based in {city}.", { age: stats.Age, city: t(content.city) })} {say(content.intro)}
        </p>
        <div className="flex flex-wrap gap-3 max-lg:flex-col max-lg:items-start">
          <ButtonLink href="#work" icon="camera" className="animate-rise" style={wait(670)} {...magnet}>{t("See my portfolio")}</ButtonLink>
          <ButtonLink href="#contact" icon="mail" look="line" className="animate-rise" style={wait(780)} {...magnet}>{t("Contact me")}</ButtonLink>
        </div>
      </div>
    </header>
  );
}
