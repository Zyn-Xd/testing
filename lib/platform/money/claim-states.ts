/* What a claim for a cost can be. Kept apart from the database code so forms can use it too. */

export const claimStates = ["waiting", "agreed", "refused", "paid"] as const;
export type ClaimState = (typeof claimStates)[number];
/** The words the agency sees. */
export const claimNames: Record<ClaimState, string> = { waiting: "To answer", agreed: "To pay back", refused: "Refused", paid: "Paid back" };
/** The words the model sees. */
export const ownClaimNames: Record<ClaimState, string> = { waiting: "Waiting for an answer", agreed: "Agreed, not paid yet", refused: "Refused", paid: "Paid back" };
export const claimTones = { waiting: "warn", agreed: "plain", refused: "bad", paid: "good" } as const satisfies Record<ClaimState, string>;
