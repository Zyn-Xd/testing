import { Icon } from "@/components/ui/icon";
import { type Block, itemsOf } from "@/lib/platform/training/rules";
import { Checklist } from "./checklist";

type Props = { blocks: Block[]; /** Where the pictures come from, before the block's id. */ pictures: string; ticks?: { block_id: string; item: string }[]; /** Where ticks are kept, before the block's id. Without it they aren't. */ keep?: string };
/** What a lesson says, the same for a model and in the agency's preview. Every word is put in as text, never as page code. */
export const Blocks = ({ blocks, pictures, ticks = [], keep }: Props) => (
  <div className="grid gap-5 text-[17px] leading-relaxed">
    {blocks.map((block) => <One key={block.id} block={block} pictures={pictures} ticked={ticks.filter((t) => t.block_id === block.id).map(({ item }) => item)} keep={keep} />)}
  </div>
);
function One({ block: { id, kind, body, url }, pictures, ticked, keep }: { block: Block; pictures: string; ticked: string[]; keep?: string }) {
  if (kind === "heading") return <h2 className="mt-3 text-2xl wrap-anywhere">{body}</h2>;
  if (kind === "tip") return <aside data-keep className="rounded-[14px] bg-card px-5 py-4"><b className="block text-sm font-semibold">Tip</b><p className="whitespace-pre-line wrap-anywhere">{body}</p></aside>;
  if (kind === "list") return <ul className="grid list-disc gap-1.5 pl-6">{itemsOf(body).map((item) => <li key={item} className="wrap-anywhere">{item}</li>)}</ul>;
  if (kind === "checklist") return <Checklist items={itemsOf(body)} ticked={ticked} path={keep && `${keep}/${id}`} />;
  if (kind === "picture") return <figure data-keep><img src={`${pictures}/${id}`} alt={body} className="max-h-[640px] w-auto max-w-full rounded-[14px]" /><figcaption aria-hidden className="mt-2 text-base text-soft wrap-anywhere">{body}</figcaption></figure>;
  if (kind === "link") return <p><a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold wrap-anywhere underline underline-offset-4">{body}<Icon name="right" className="ml-1.5" /><span className="sr-only"> (opens in a new tab)</span></a><span className="block text-base text-soft wrap-anywhere">{url}</span></p>;
  return <p className="whitespace-pre-line wrap-anywhere">{body}</p>;
}
