"use client";

import { useState } from "react";
import { Button } from "@/components/studio/ui";
import type { SignerLink } from "@/lib/platform/contracts/types";

/** Links made just now. They can't be shown again, because we only keep a hash of each. */
export function SignerLinks({ links }: { links: SignerLink[] }) {
  const [said, setSaid] = useState("");
  const copy = async (url: string, name: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setSaid(`Copied the link for ${name}.`);
    } catch {
      setSaid("Your browser didn’t allow copying. Select the link and copy it yourself.");
    }
  };
  return (
    <div className="grid gap-4">
      <p>No email was sent. Copy each link and send it to that person yourself. Anyone who has a link can sign with it, so don’t share it more widely.</p>
      <ul className="grid gap-4">
        {links.map((link) => {
          const url = `${location.origin}${link.path}`;
          return (
            <li key={link.id} className="flex flex-wrap items-end gap-3">
              <label className="block flex-1 basis-64 font-semibold">Link for {link.name}<input readOnly value={url} onFocus={(e) => e.target.select()} className="mt-1.5 block min-h-12 w-full rounded-[14px] border-2 border-line bg-card px-3.5 py-2 font-normal" /></label>
              <Button look="quiet" icon="copy" onClick={() => copy(url, link.name)} aria-label={`Copy the link for ${link.name}`}>Copy</Button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="empty:hidden">{said}</p>
      <p className="text-soft">We can’t show {links.length === 1 ? "this link" : "these links"} again. If you lose one, you can make a new one here.</p>
    </div>
  );
}
