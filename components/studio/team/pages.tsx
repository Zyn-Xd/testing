import Link from "next/link";

const link = "inline-flex min-h-11 items-center font-semibold underline underline-offset-4";

/** Newer and older links. `address` makes the link for a page, so filters are kept. */
export function Pages({ page, total, size, address }: { page: number; total: number; size: number; address: (page: number) => string }) {
  const last = Math.max(1, Math.ceil(total / size));
  if (last === 1 && page === 1) return null;
  return (
    <nav aria-label="Pages" className="mt-5 flex flex-wrap items-center gap-x-6">
      {page > 1 && <Link href={address(Math.min(page - 1, last))} className={link}>Newer</Link>}
      <span className="text-soft">Page {page} of {last}</span>
      {page < last && <Link href={address(page + 1)} className={link}>Older</Link>}
    </nav>
  );
}
