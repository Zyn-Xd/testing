import type { Statement } from "../../server/env";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";

/** What to say when one of the database's own rules (migrations/0050_money.sql) stops a change. */
const reasons: Record<string, string> = {
  "money:state": "That has already been done, or can’t be done now. Reload the page to see where it stands.",
  "money:started": "An invoice has already been issued, so the numbers can’t start somewhere else.",
  "money:discount": "The money off doesn’t match the price. Save it again.",
  "money:locked": "This has been issued, so it can’t be changed. Void it or credit it instead.",
  "money:stale": "This was changed somewhere else in the meantime. Reload the page and try again.",
  "money:quote": "Only an accepted quote can be turned into an invoice.",
  "money:empty": "Add at least one line with a price first.",
  "money:sums": "The lines don’t add up to the total. Save it again.",
  "money:credit": "That is more than is left to credit.",
  "money:paid": "Money has been paid on this invoice. Refund it first, or use a credit note.",
  "money:credited": "This invoice has a credit note, so it can’t be voided.",
  "money:invoiced": "There is an invoice for this quote. Void or delete that first.",
  "money:expense": "One of those expenses is already on an invoice.",
  "money:unpayable": "Payments can only be recorded on an issued invoice.",
  "money:over": "That is more than is still owed.",
  "money:refund": "That would refund more than was paid.",
  "money:billed": "This expense is on an invoice, so it can’t be changed. Take it off the invoice first.",
  "money:owed": "That is more than the model is owed, after advances and costs.",
  "money:mother_owed": "That is more than this agency is due.",
  "money:mother": "This model already has a mother agency on some of those days. End that one first.",
  "stay:twice": "This model already has a bed somewhere on some of those nights.",
  "stay:full": "There’s no free bed on at least one of those nights.",
  "stay:beds": "More people than that are booked to stay there. Move someone first.",
  "payrun:locked": "This pay run is marked as paid, so it can’t be changed. Undo it first.",
  "payrun:unpaid": "Not every payment on this run could be recorded, so none were. Reload the page and check it.",
  "payrun:unapproved": "A second person has to approve this pay run first. Reload the page to see where it stands.",
  "payrun:bank": "Someone’s bank details changed after this was approved. Check them, then approve it again.",
  team_nothing_changed: "Someone else has just changed this, or it was already done. Reload the page to see where it stands.",
  "job_hour_rules.claims": "The overtime on this booking already has an invoice.",
  "money_documents.from_job_id": "This booking already has an invoice.",
  "money_documents.from_quote_id": "This quote already has an invoice.",
};

/** Saves changes together. If one breaks a rule, none are saved and the visitor hears why. */
export async function change<T>(statements: Statement[]) {
  try {
    return await env.DB.batch<T>(statements);
  } catch (error) {
    const said = `${error} ${error instanceof Error ? error.cause : ""}`;
    const reason = Object.keys(reasons).find((key) => said.includes(key));
    if (reason) throw new Refuse(409, reasons[reason]);
    throw error;
  }
}
