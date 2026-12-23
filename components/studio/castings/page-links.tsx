import Link from "next/link";

/** Newer and older. `query` keeps the filters that are on. */
export function PageLinks({ path, query = {}, page, more }: { path: string; query?: Record<string, string>; page: number; more: boolean }) {
  if (page === 1 && !more) return null;
  const to = (n: number) => `${path}?${new URLSearchParams({ ...query, page: String(n) })}`;
  const style = "inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4";
  return (
    <nav aria-label="Pages" className="mt-5 flex items-center gap-4">
      {page > 1 && <Link className={style} href={to(page - 1)}>Newer</Link>}
      <span className="text-soft">Page {page}</span>
      {more && <Link className={style} href={to(page + 1)}>Older</Link>}
    </nav>
  );
}
