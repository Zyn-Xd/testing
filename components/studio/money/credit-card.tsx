import Link from "next/link";
import { moneyText } from "@/lib/platform/money";
import { getCredit } from "@/lib/platform/money/credit-terms";
import { isOver } from "@/lib/platform/money/credit-words";
import type { Org } from "@/lib/platform/types";
import { SaveForm } from "../save-form";
import { Badge, Card, Input } from "../ui";
import { linkStyle } from "./parts";

/** A client's credit terms on their own page. Only for people who see money. */
export async function CreditCard({ org, id }: { org: Org; id: string }) {
  const credit = await getCredit(org, id);
  return (
    <Card title="Credit">
      {credit && (
        <div className="mb-4 grid gap-1">
          <p className="flex flex-wrap items-center gap-2">
            <span>{`Owes ${moneyText(credit.owed, org.currency)}${credit.credit_limit === null ? "" : ` of ${moneyText(credit.credit_limit, org.currency)}`}`}</span>
            {credit.on_stop === 1 && <Badge tone="bad">on stop</Badge>}
            {isOver(credit) && <Badge tone="warn">over the limit</Badge>}
          </p>
          {credit.on_stop === 1 && <p className="wrap-anywhere">{credit.reason}</p>}
        </div>
      )}
      <SaveForm key={JSON.stringify(credit)} path={`${org.handle}/money/credit/${id}`} method="PUT" button="Save" className="grid gap-4">
        <Input label="Most they may owe at once (empty means no limit)" name="limit" inputMode="decimal" maxLength={20} defaultValue={credit?.credit_limit == null ? "" : (credit.credit_limit / 100).toFixed(2)} />
        <label className="flex min-h-11 items-center gap-2.5 font-semibold"><input type="checkbox" name="on_stop" defaultChecked={credit?.on_stop === 1} className="size-5 flex-none accent-ink" />On stop: no new work for now</label>
        <Input label="Why (needed when they’re on stop)" name="reason" maxLength={300} defaultValue={credit?.reason} />
      </SaveForm>
      <p className="mt-3 text-soft">You’re warned before confirming a booking or issuing an invoice, but never stopped. People who don’t see money are only told a client is on stop, not why.</p>
      <Link href={`/studio/${org.handle}/money/credit`} className={linkStyle}>Everyone’s credit</Link>
    </Card>
  );
}
