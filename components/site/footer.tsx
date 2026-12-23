"use client";

import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useLang, useSite } from "../providers";
import { ButtonLink } from "../ui/button";
import { Icon, type IconName } from "../ui/icon";
import { animate, calm, magnet } from "../ui/motion";

const pages = [["Portfolio", "/demo#work"], ["Lookbook", "/demo#look"], ["Measurements", "/demo#stats"], ["Dates", "/demo#dates"], ["Questions", "/demo#faq"]];
const credits = [
  ["Ricky Shirke", "cqSoOuxkNhI"], ["Oleg Brovchenko", "1Mh5VhVo8cY"], ["Devin Santiago", "jaQTN9X98wA"], ["Freddy Rezvanian", "BY9i9My-cbk"], ["Brian Lawson", "UWfmtrn0mcU"], ["Prayag Tejwani", "cJYtevrRpPk"], ["Polina Kuzovkova", "rOuTz5d10k8"],
  ["Duane Mendes", "p-gGii_xGK8"], ["Ryanwar Hanif", "OakiR2-vbYg"], ["Sage Atlas", "2IPmc_SiPsM"], ["zana pq", "oWm5XKMpPY0"], ["Prateek Saxena", "v74Wvs9RWRw"], ["Martin Martz", "mp5IF8Dpa5E"], ["Mason C", "cBKz18f_ZCE"],
];
const row = "inline-flex min-h-11 items-center gap-2.5 text-lg";
const underline = "bg-linear-to-r from-current to-current bg-[length:0_2px] bg-[0_78%] bg-no-repeat transition-[background-size] duration-350 hover:bg-[length:100%_2px]";

export function Footer() {
  const { t } = useLang();
  const { content, email } = useSite();
  const [copied, setCopied] = useState("");

  const copyEmail = async () => {
    const done = await navigator.clipboard.writeText(email).then(() => true, () => false);
    setCopied(done ? "Email copied" : "Copying is blocked here");
    setTimeout(() => setCopied(""), 2200);
  };

  return (
    <footer className="gutter overflow-hidden rounded-t-[44px] bg-plum pt-[clamp(48px,7vw,96px)] pb-9 text-white">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid gap-x-[5vw] gap-y-11 sm:grid-cols-2 lg:grid-cols-[minmax(0,6fr)_minmax(0,2fr)_minmax(0,4fr)]">
          <div className="sm:max-lg:col-span-2">
            <h2 className="mb-7 max-w-[8em] text-[clamp(44px,5.6vw,76px)]">{t("Got a job in mind?")}</h2>
            <ButtonLink look="onDark" icon="calendar" href="/demo#contact" {...magnet}>{t("Start a booking")}</ButtonLink>
          </div>
          <nav aria-label={t("Footer")}>
            <Title>{t("Pages")}</Title>
            <ul>{pages.map(([text, href]) => <li key={href}><a href={href} className={cn(row, underline)}>{t(text)}</a></li>)}</ul>
          </nav>
          <div>
            <Title>{t("Contact")}</Title>
            <ul className="font-semibold">
              <li><button type="button" onClick={copyEmail} className={cn(row, underline)}><Icon name="mail" /><span aria-live="polite">{copied ? t(copied) : email}</span></button></li>
              {content.instagram && <Fact icon="instagram">{content.instagram}</Fact>}
              <Fact icon="pin">{t(content.city)}</Fact>
              {content.city === "London" && <LondonTime />}
            </ul>
          </div>
        </div>
        <BigName name={content.name} />
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-1.5 border-t border-white/17 pt-[18px] text-[15px] text-[#d9c3cf]">
          <p className="max-w-[86ch] leading-[1.7]">
            {t("Sample photos from Unsplash by")}{" "}
            {credits.map(([name, id], i) => <Fragment key={id}>{i > 0 && ", "}<a className="underline" href={`https://unsplash.com/photos/${id}`}>{name}</a></Fragment>)}. {t("Uicons by")} <a className="underline" href="https://www.flaticon.com/uicons">Flaticon</a>.
          </p>
          <a href="#top" className={cn(row, underline, "font-semibold text-white")}><Icon name="up" />{t("Back to top")}</a>
        </div>
      </div>
    </footer>
  );
}

const Title = ({ children }: { children: ReactNode }) => <h3 className="mb-2 text-2xl text-[#d9c3cf]">{children}</h3>;
const Fact = ({ icon, children }: { icon: IconName; children: ReactNode }) => <li><span className={row}><Icon name={icon} /><span>{children}</span></span></li>;

function LondonTime() {
  const { t } = useLang();
  const [time, setTime] = useState("");
  useEffect(() => {
    const tick = () => setTime(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }));
    tick();
    const timer = setInterval(tick, 15_000);
    return () => clearInterval(timer);
  }, []);
  return time ? <Fact icon="clock">{time} {t("in London now")}</Fact> : null;
}

/** The name across the full width. The letters fade in each time you reach it. */
function BigName({ name }: { name: string }) {
  const line = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<number>();

  useEffect(() => {
    const el = line.current;
    const holder = el?.parentElement;
    if (!el || !holder) return;
    const fit = () => {
      const { fontSize, width } = el.style;
      Object.assign(el.style, { fontSize: "100px", width: "max-content" });
      const natural = el.offsetWidth;
      Object.assign(el.style, { fontSize, width });
      setSize(((100 * holder.clientWidth) / natural) * 0.995);
    };
    const resized = new ResizeObserver(fit);
    resized.observe(holder);
    void document.fonts.ready.then(fit);

    let hidden = false;
    const letters = [...el.children] as HTMLElement[];
    const hide = (on: boolean) => {
      hidden = on;
      for (const letter of letters) letter.style.opacity = on ? "0" : "";
    };
    const reached = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.3 && hidden) {
          hide(false);
          letters.forEach((letter, i) => animate(letter, [{ opacity: 0, transform: "translateY(45%)", filter: "blur(10px)" }, { opacity: 1, transform: "none", filter: "blur(0)" }], { delay: i * 95, duration: 1100 }));
        } else if (!entry.isIntersecting) hide(true);
      },
      { threshold: [0, 0.3] },
    );
    if (!calm()) reached.observe(el);
    return () => {
      resized.disconnect();
      reached.disconnect();
    };
  }, [name]);

  return (
    <div ref={line} aria-hidden style={{ fontSize: size }} className="mt-[clamp(44px,7vw,100px)] mb-[22px] flex cursor-default justify-between font-display text-[17vw] leading-[.78] font-extrabold tracking-[-.03em] whitespace-nowrap select-none">
      {[...name.toUpperCase()].map((char, i) => (
        <span key={i} className="inline-block transition-[color,translate] duration-450 ease-spring hover:-translate-y-[5%] hover:text-red">{char === " " ? "\u00a0" : char}</span>
      ))}
    </div>
  );
}
