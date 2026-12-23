"use client";

import { type ComponentProps, useId } from "react";
import { cn } from "@/lib/cn";

type Shared = { label: string; error?: string };
const box = (error?: string) =>
  cn(
    "w-full rounded-2xl border-2 bg-[#fbf7f9] px-[18px] pt-[27px] pb-[9px] leading-[1.4] text-plum transition focus:border-plum focus:bg-white focus:shadow-[0_0_0_4px_#ef4b3240] focus:outline-none",
    error ? "border-[#b3200c]" : "border-[#dccfd6]",
  );

/** A text box with its name inside the frame and room for an error underneath. */
export function TextField({ label, error, ...rest }: ComponentProps<"input"> & Shared) {
  const id = useId();
  return (
    <Frame id={id} label={label} error={error}>
      <input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} className={cn(box(error), "min-h-[62px]")} {...rest} />
    </Frame>
  );
}

export function TextArea({ label, error, ...rest }: ComponentProps<"textarea"> & Shared) {
  const id = useId();
  return (
    <Frame id={id} label={label} error={error}>
      <textarea id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} className={cn(box(error), "block min-h-32 resize-y")} {...rest} />
    </Frame>
  );
}

function Frame({ id, label, error, children }: Shared & { id: string; children: React.ReactNode }) {
  return (
    <div className="relative">
      <label htmlFor={id} className="pointer-events-none absolute top-[9px] left-5 text-sm leading-[1.3] font-semibold text-[#6a5562]">{label}</label>
      {children}
      {error && <span id={`${id}-error`} className="mt-1.5 block text-[15px] font-semibold text-[#a51c09]">{error}</span>}
    </div>
  );
}
