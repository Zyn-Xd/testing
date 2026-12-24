/** Apart from charges.ts, so a form can use the names without the database. */
export const chargeKinds = ["advance", "cost"] as const;
export type ChargeKind = (typeof chargeKinds)[number];
export const chargeNames: Record<ChargeKind, string> = { advance: "Advance", cost: "Cost paid for them" };
