/** Money is kept as whole pence or cents, so sums are exact. */
// Adding 0 turns minus zero, which would show as "-£0.00", into plain zero.
export const moneyText = (amount: number, currency: string) => new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount / 100 + 0);
/** Reads "1,250.50" as 125050. Null when it isn't an amount. */
export function readMoney(text: string) {
  const clean = text.replace(/[,\s£$€]/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, part = ""] = clean.split(".");
  return Number(whole) * 100 + Number(part.padEnd(2, "0"));
}
