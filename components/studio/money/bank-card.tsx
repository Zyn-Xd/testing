import { shortDay } from "@/lib/platform/bookings/days";
import { FRESH_DAYS, isFresh, type MaskedBank, maskText } from "@/lib/platform/money/bank-rules";
import { Fold, Press, SaveForm } from "../save-form";
import { Badge, Card, Input } from "../ui";
import { ShowBank } from "./show-bank";

export const dayOf = (time: number) => shortDay(new Date(time).toISOString().slice(0, 10));

/** Where one model is paid. `path` is their address in the API. On the model's own page `own` asks for their password, and there's no way to see the full numbers. */
export function BankCard({ name, bank, path, now, own = false }: { name: string; bank: MaskedBank | null; path: string; now: number; own?: boolean }) {
  const who = bank?.changed_by === "model" ? (own ? "you" : "the model") : own ? "your agency" : "your team";
  return (
    <Card title="Bank details" className="mb-5 print:hidden">
      {bank ? (
        <div className="mb-2 grid gap-1">
          <p className="font-semibold wrap-anywhere">{`${bank.holder}, ${maskText(bank).toLowerCase().replace("iban", "IBAN")}`}</p>
          <p className="text-soft">{`Last changed ${dayOf(bank.changed_at)} by ${who}`}</p>
          {!own && isFresh(bank.changed_at, now) && <p><Badge tone="warn">{`New in the last ${FRESH_DAYS} days`}</Badge> Fraudsters pretend to be someone and ask for new details. Phone or see {name} before you pay.</p>}
        </div>
      ) : <p className="mb-2 text-soft">{own ? "None yet. Add them so your agency knows where to pay you." : "None yet. The model can add them from their account, or you can here."}</p>}
      <div className="flex flex-wrap gap-x-6">
        {bank && !own && <ShowBank path={path} name={name} />}
        {bank && <Press path={path} ask="Delete these bank details?" about={`the bank details of ${name}`}>Delete</Press>}
      </div>
      <Fold title={bank ? "Change them" : "Add them"}>
        <SaveForm path={path} button="Save bank details">
          <Input label="Name on the account" name="holder" required maxLength={70} autoComplete="off" className="sm:col-span-2" />
          <Input label="Sort code" name="sort_code" inputMode="numeric" maxLength={20} autoComplete="off" />
          <Input label="Account number" name="account_number" inputMode="numeric" maxLength={20} autoComplete="off" />
          <p className="text-soft sm:col-span-2">Or, for an account outside the UK:</p>
          <Input label="IBAN" name="iban" maxLength={60} autoComplete="off" />
          <Input label="BIC (optional)" name="bic" maxLength={20} autoComplete="off" />
          {own && <Input label="Your password, to be sure it’s you" name="password" type="password" required autoComplete="current-password" className="sm:col-span-2" />}
        </SaveForm>
      </Fold>
      <p className="text-soft">{own ? "Only people at your agency who handle money can see them. They’re told when you change them." : "Only people who see money can read these. Looking at them and changing them is written in the history."}</p>
    </Card>
  );
}
