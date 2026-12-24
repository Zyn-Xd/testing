import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { writeCsv } from "../clients/csv";
import { chargeNames } from "../money/charge-kinds";
import { getStatement } from "../money/payouts";
import { getAccess } from "./access";
import type { Visit } from "./visit";

/** A model's own statement, or null when their agency doesn't show pay here. Invoice numbers are between the agency and the client, so they're left out. */
export async function ownPay(visit: Visit) {
  if (!(await getAccess(visit.org_id)).pay) return null;
  const { sums, earnings, payouts, charges } = await getStatement(visit.org_id, visit.model_id);
  return { sums, payouts, charges, earnings: earnings.map(({ document_id: _, number: __, ...earning }) => earning) };
}
export type OwnPay = NonNullable<Awaited<ReturnType<typeof ownPay>>>;

export type PayYear = { year: string; earned: number; received: number };
/** Each calendar year: their share of what was invoiced, and the money that reached them. Advances reached them too. Costs didn't. */
export async function payYears({ org_id, model_id }: Visit) {
  return (await env.DB.prepare(
    `SELECT year, sum(earned) AS earned, sum(received) AS received FROM (
       SELECT substr(issued_on, 1, 4) AS year, share AS earned, 0 AS received FROM money_earnings WHERE org_id = ?1 AND model_id = ?2
       UNION ALL SELECT substr(paid_on, 1, 4), 0, amount FROM money_payouts WHERE org_id = ?1 AND model_id = ?2
       UNION ALL SELECT substr(charged_on, 1, 4), 0, amount FROM money_charges WHERE org_id = ?1 AND model_id = ?2 AND kind = 'advance'
     ) GROUP BY year ORDER BY year DESC LIMIT 50`,
  ).bind(org_id, model_id).all<PayYear>()).results;
}

export async function payCsv(visit: Visit) {
  const pay = await ownPay(visit);
  if (!pay) throw new Refuse(403, "Your agency doesn’t show pay here. Ask them for a statement.");
  const amount = (pence: number) => pence / 100;
  const lines: (string | number)[][] = [
    ...pay.earnings.map((e) => [e.issued_on, "Work", e.description, e.bill_name, amount(e.net), amount(e.fee), amount(e.share), e.settled ? "Yes" : "Not yet"]),
    ...pay.payouts.map((p) => [p.paid_on, "Paid to you", p.note, "", "", "", amount(-p.amount), ""]),
    ...pay.charges.map((c) => [c.charged_on, chargeNames[c.kind], c.what, "", "", "", amount(-c.amount), ""]),
  ];
  return writeCsv([["Date", "Kind", "For", "Client", "Fee", "Commission", `Yours (${visit.currency})`, "Client has paid"], ...lines.sort((a, b) => String(b[0]).localeCompare(String(a[0])))]);
}
