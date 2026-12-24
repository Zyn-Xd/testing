"use client";

import { shows } from "@/lib/platform/site/rules";
import type { SitePage } from "@/lib/platform/site/types";
import { Card } from "../ui";
import { BothField, Tick } from "./fields";
import { ImagePicker, usePhoto } from "./image-picker";

/** Says how long something is, and when it will probably be cut short. */
const Length = ({ text, most, name }: { text: string; most: number; name: string }) => (
  <p className={text.length > most ? "text-sm font-semibold text-error" : "text-sm text-soft"}>{text.length > most ? `${text.length} letters. Search engines usually cut a ${name} after about ${most}.` : `${text.length} of about ${most} letters.`}</p>
);

type Page = Pick<SitePage, "kind" | "name" | "title" | "description" | "share" | "noindex" | "sections">;
/** How a page looks in search results and when its link is shared, with the words that decide it. */
export function SearchFields({ page, site, address, onChange }: { page: Page; site: string; address: string; onChange: (part: Partial<Page>) => void }) {
  const opening = page.sections.find((s) => s.type === "opening" && !s.hidden);
  const title = page.title.en || (page.kind === "home" ? site : `${page.name.en}, ${site}`);
  const description = page.description.en || (opening?.type === "opening" ? opening.text.en.slice(0, 200) : "");
  const cut = (text: string, most: number) => (text.length > most ? `${text.slice(0, most).trimEnd()}…` : text);
  const photo = usePhoto(page.share ?? "");
  return (
    <Card title="Search and sharing">
      <div className="grid gap-5">
        <div className="grid gap-1.5"><BothField label="Title for search engines (optional)" value={page.title} max={70} onChange={(next) => onChange({ title: next })} /><Length text={title} most={shows.title} name="title" /></div>
        <div className="grid gap-1.5"><BothField label="Description for search engines (optional)" area value={page.description} max={200} onChange={(next) => onChange({ description: next })} /><Length text={description} most={shows.description} name="description" /></div>
        <div><p className="mb-1 text-sm font-semibold">Photo for shared links (optional)</p><ImagePicker label="a photo to share" value={page.share ?? ""} onChange={(share) => onChange({ share: share || undefined })} /><p className="mt-1 text-sm text-soft">Without one, the first photo on the page is used.</p></div>
        <Tick label="Ask search engines to leave this page out" on={page.noindex === true} onChange={(on) => onChange({ noindex: on || undefined })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <figure>
            <figcaption className="mb-1.5 text-sm font-semibold">In search results</figcaption>
            <div className="rounded-[10px] border border-line p-4">{page.noindex ? <p className="text-soft">This page asks not to be listed.</p> : <><p className="text-sm break-all text-soft">{address}</p><p className="my-0.5 text-lg leading-snug font-semibold break-words">{cut(title, shows.title)}</p><p className="text-sm break-words text-soft">{cut(description, shows.description) || "No description. Search engines pick some words from the page."}</p></>}</div>
          </figure>
          <figure>
            <figcaption className="mb-1.5 text-sm font-semibold">As a shared link</figcaption>
            <div className="overflow-hidden rounded-[10px] border border-line">
              {photo && <img src={photo} alt="" className="aspect-[1.9] w-full bg-card object-cover" />}
              <div className="p-4"><p className="leading-snug font-semibold break-words">{cut(title, 70)}</p><p className="mt-0.5 text-sm break-words text-soft">{cut(description, 110)}</p></div>
            </div>
          </figure>
        </div>
      </div>
    </Card>
  );
}
