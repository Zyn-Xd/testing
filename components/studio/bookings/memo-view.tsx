import { type Memo, memoLines } from "@/lib/platform/bookings/memo";

/** A deal memo to read, the same for staff and for the model. */
export const MemoView = ({ memo }: { memo: Memo }) => (
  <dl className="grid gap-x-5 gap-y-2 sm:grid-cols-[190px_1fr]">
    {memoLines(memo).map(([name, value]) => <div key={name} className="contents"><dt className="text-soft max-sm:mt-1.5">{name}</dt><dd className="wrap-anywhere whitespace-pre-line">{value}</dd></div>)}
  </dl>
);
