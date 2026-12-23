/* Words to chase a late invoice with. No database, and nothing is sent: they open in the reader's own mail app. */

export type Late = { client: string; number: string; owed: string; due: string; days: number; agency: string; me: string; payment: string };

/** Gets firmer after a month. It says what is owed and asks, and makes no legal threats or charges. */
export function reminder({ client, number, owed, due, days, agency, me, payment }: Late) {
  const late = days === 1 ? "1 day" : `${days} days`;
  const ask = days <= 30
    ? "It may just have been missed. Could you tell me when we can expect it? If it’s already on its way, please ignore this."
    : "Please pay it this week, or tell me today if something is holding it up, so we can sort it out.";
  return {
    subject: days <= 30 ? `Reminder: invoice ${number}` : `Invoice ${number} is ${late} late`,
    body: [`Dear ${client || "team"},`, `Invoice ${number} was due on ${due} and is now ${late} late. ${owed} is still to pay.`, ask, ...(payment ? [`How to pay:\n${payment}`] : []), `Kind regards,\n${me}\n${agency}`].join("\n\n"),
  };
}
