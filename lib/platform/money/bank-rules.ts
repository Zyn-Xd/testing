/* What bank details have to look like, without the database, so it can be tested on its own. */

export type Bank = { holder: string; sort_code: string; account_number: string; iban: string; bic: string };
/** What pages get instead of the details themselves. `ends` is the last four characters. */
export type MaskedBank = { holder: string; abroad: number; ends: string; changed_by: "agency" | "model"; changed_at: number };

/** How long a change stays worth a second look before paying. */
export const FRESH_DAYS = 30;
export const isFresh = (changedAt: number, now: number) => now - changedAt < FRESH_DAYS * 86_400_000;

/** The check built into every IBAN: moved around and read as one long number, it leaves 1 when divided by 97. */
export function ibanOk(iban: string) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  let rest = 0;
  for (const character of iban.slice(4) + iban.slice(0, 4)) for (const digit of String(parseInt(character, 36))) rest = (rest * 10 + Number(digit)) % 97;
  return rest === 1;
}

/** Takes out spaces and dashes, and says what is wrong in words that are safe to show. They never repeat the number. */
export function readBankText(given: Bank): Bank | string {
  const tidy = (value: string) => value.replace(/[\s\-.]/g, "").toUpperCase();
  const [sort_code, account_number, iban, bic] = [given.sort_code, given.account_number, given.iban, given.bic].map(tidy);
  if (!sort_code && !account_number && !iban && !bic) return "Fill in the sort code and account number, or the IBAN.";
  if ((sort_code || account_number) && (iban || bic)) return "Fill in the sort code and account number, or the IBAN, but not both.";
  if (sort_code || account_number) {
    if (!/^\d{6}$/.test(sort_code)) return "The sort code should be 6 digits.";
    if (!/^\d{8}$/.test(account_number)) return "The account number should be 8 digits. If it’s shorter, put zeros in front.";
  } else {
    if (!iban) return "The IBAN is empty.";
    if (!ibanOk(iban)) return "The IBAN doesn’t add up. Check it for a typing mistake.";
    if (bic && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(bic)) return "The BIC should be 8 or 11 letters and numbers.";
  }
  return { holder: given.holder, sort_code, account_number, iban, bic };
}

export const maskText = ({ abroad, ends }: Pick<MaskedBank, "abroad" | "ends">) => `${abroad ? "IBAN" : "Account"} ending ${ends}`;
/** In the groups people read them out in. */
export const spaced = ({ sort_code, account_number, iban, bic }: Omit<Bank, "holder">): [string, string][] =>
  iban ? [["IBAN", iban.replace(/(.{4})(?=.)/g, "$1 ")], ...(bic ? [["BIC", bic] as [string, string]] : [])] : [["Sort code", sort_code.replace(/(\d\d)(?=\d)/g, "$1-")], ["Account number", account_number]];
