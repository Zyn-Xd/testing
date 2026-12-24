import type { choices } from "@/lib/platform/site/filter";
import { sizeText } from "@/lib/format";
import { pagePath } from "@/lib/platform/site/rules";
import { siteWords } from "@/lib/platform/site/words";
import type { View } from "./view";

const box = "mt-2 block min-h-13 w-full rounded-[min(var(--corner),14px)] border-2 border-ink bg-page px-4 text-[17px] font-normal text-ink";

type Props = { view: View; section: string; board: string; offered: ReturnType<typeof choices>; count: number };

/** Choices for a list of models. A plain form, so it works without JavaScript, and what someone chose is in the address to share. */
export function Filters({ view, section, board, offered, count }: Props) {
  const words = siteWords[view.lang];
  const { wanted } = view;
  const path = pagePath(view.site.handle, view.slug, view.lang);
  const kept = [...new URLSearchParams(view.preview), ...(board ? [["board", board]] : [])];
  const chosen = wanted.find || wanted.hair || wanted.eyes || wanted.from !== null || wanted.to !== null;
  const height = (name: "from" | "to") => (
    <label className="block font-semibold">{words[name]}
      <select name={name} defaultValue={wanted[name] ?? ""} className={box}>
        <option value="">{words.anyHeight}</option>
        {offered.heights.map((cm) => <option key={cm} value={cm}>{`${sizeText(cm, "cm", view.lang)} / ${sizeText(cm, "in", view.lang, "Height")}`}</option>)}
      </select>
    </label>
  );
  const colour = (name: "hair" | "eyes") => offered[name].length > 0 && (
    <label className="block font-semibold">{words[name]}
      <select name={name} defaultValue={offered[name].find((one) => one.toLowerCase() === wanted[name].toLowerCase()) ?? ""} className={box}>
        <option value="">{words.anyColour}</option>
        {offered[name].map((one) => <option key={one} value={one}>{sizeText(one, "cm", view.lang)}</option>)}
      </select>
    </label>
  );
  return (
    <div className="grid gap-5">
      <form role="search" aria-label={words.filter} action={`${path}#s-${section}`} className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
        {kept.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
        {offered.name && <label className="col-span-2 block font-semibold lg:col-span-1">{words.find}<input type="search" name="find" defaultValue={wanted.find} maxLength={80} className={box} /></label>}
        {offered.heights.length > 0 && <>{height("from")}{height("to")}</>}
        {colour("hair")}
        {colour("eyes")}
        <button type="submit" className="col-span-2 min-h-13 rounded-[min(var(--corner),14px)] border-2 border-ink bg-ink px-6 font-semibold text-page hover:underline lg:col-span-1">{words.filterNow}</button>
      </form>
      {chosen && count > 0 && <p className="flex flex-wrap items-center gap-x-5"><span role="status">{count === 1 ? words.matchedOne : words.matched.replace("{n}", String(count))}</span><a href={`${path}${view.preview}#s-${section}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{words.showAll}</a></p>}
    </div>
  );
}
