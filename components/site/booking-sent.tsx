"use client";

import { type RefObject, useEffect, useRef, useState } from "react";
import { asText } from "@/lib/booking";
import { useLang, usePicks } from "../providers";
import { Button } from "../ui/button";
import { Icon } from "../ui/icon";
import { scrollStyle } from "../ui/motion";
import { useBooking } from "./booking-state";

export function BookingSent({ panel }: { panel: RefObject<HTMLDivElement | null> }) {
  const { lang, t } = useLang();
  const { picks } = usePicks();
  const { draft, setSent, setStep } = useBooking();
  const [copied, setCopied] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const text = asText(draft, picks, lang);

  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ behavior: scrollStyle(), block: "start" });
  }, [panel]);

  const copy = async () => {
    const done = await navigator.clipboard.writeText(text).then(() => true, () => false);
    setCopied(done ? "Copied" : "Copying is blocked here");
    setTimeout(() => setCopied(""), 2200);
  };

  return (
    <div ref={box} tabIndex={-1} className="grid animate-rise content-center gap-[18px] px-[clamp(16px,3.4vw,48px)] py-[30px] text-plum outline-none">
      <span aria-hidden className="grid size-16 animate-pop place-items-center rounded-full bg-red text-2xl"><Icon name="check" /></span>
      <h3 className="text-[clamp(36px,4.4vw,52px)]">{t("Your request has been sent")}</h3>
      <p>{t("I’ll reply to {email}. Nothing is confirmed until we both agree. Here’s a copy of what you sent.", { email: draft.email.trim() })}</p>
      <pre className="rounded-2xl bg-[#f6eef2] p-[18px] font-sans text-base whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</pre>
      <div className="flex flex-wrap gap-3">
        <Button look="line" icon="copy" onClick={copy}><span role="status">{t(copied || "Copy request")}</span></Button>
        <Button look="line" onClick={() => { setSent(false); setStep(0); }}>{t("Send another request")}</Button>
      </div>
    </div>
  );
}
