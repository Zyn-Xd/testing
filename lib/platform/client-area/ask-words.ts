/* The words for what clients ask. Kept apart from the database code so forms can use them too. */

export type AskKind = "booking" | "confirm" | "release";
export type AskState = "waiting" | "agreed" | "refused" | "closed";
/** What the client sees. */
export const ownAskStates: Record<AskState, string> = { waiting: "Waiting for an answer", agreed: "Agreed", refused: "Turned down", closed: "Closed" };
/** What the agency sees. */
export const askStates: Record<AskState, string> = { waiting: "To answer", agreed: "Agreed", refused: "Turned down", closed: "Closed" };
export const askTones = { waiting: "warn", agreed: "good", refused: "bad", closed: "plain" } as const satisfies Record<AskState, string>;
export const askKinds: Record<AskKind, string> = { booking: "New booking", confirm: "Please confirm", release: "Let it go" };
