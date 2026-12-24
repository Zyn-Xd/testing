import { TextLink } from "./ui";

/** Makes the address of another page of a list, keeping the search and filters that are on. */
export const toPage = (path: string, query: Record<string, string> = {}, name = "page") => (page: number) =>
  `${path}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(query).filter(([, value]) => value)), [name]: String(page) })}`;

type Props = { page: number; to: (page: number) => string; label?: string } & ({ total: number; size: number } | { more: boolean });
/** Links to the pages either side. Give it `total` and `size`, or only `more` for a list that isn't counted. */
export function Pages({ page, to, label = "Pages", ...list }: Props) {
  const last = "size" in list ? Math.max(1, Math.ceil(list.total / list.size)) : null;
  const more = "size" in list ? page < last! : list.more;
  if (page === 1 && !more) return null;
  return (
    <nav aria-label={label} className="mt-5 flex flex-wrap items-center gap-x-5">
      {/* An address can ask for a page past the end, so this goes back to one that exists. */}
      {page > 1 && <TextLink href={to(Math.min(page - 1, last ?? page))}>Previous</TextLink>}
      <span className="text-soft">Page {page}{last && ` of ${last}`}</span>
      {more && <TextLink href={to(page + 1)}>Next</TextLink>}
    </nav>
  );
}
