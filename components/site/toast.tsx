"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { usePicks, useLang, useViewer } from "../providers";
import { ButtonLink } from "../ui/button";

export function Toast() {
  const { t } = useLang();
  const { picks, notice, clearNotice } = usePicks();
  const { shown } = useViewer();
  // Keeps the words in place while the message slides away.
  const [text, setText] = useState("");
  if (notice && notice !== text) setText(notice);
  const open = Boolean(notice) && !shown;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(clearNotice, 3600);
    return () => clearTimeout(timer);
  }, [notice, picks, clearNotice]);

  return (
    <div
      inert={!open}
      data-no-print
      className={cn(
        "fixed bottom-6 left-1/2 z-10 flex w-max max-w-[calc(100vw-32px)] -translate-x-1/2 items-center gap-4 rounded-full bg-white py-2 pr-2.5 pl-[22px] font-semibold text-plum shadow-[0_16px_40px_#0007] transition duration-450 ease-out-soft",
        !open && "translate-y-24 opacity-0",
      )}
    >
      <span role="status">{t(text, { n: picks.length })}</span>
      <ButtonLink small href="/demo#contact" onClick={clearNotice}>{t("See my picks")}</ButtonLink>
    </div>
  );
}
