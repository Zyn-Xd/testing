export const checkKinds = ["identity", "work", "guardian", "licence"] as const;
export type CheckKind = (typeof checkKinds)[number];
export type ModelCheck = { kind: CheckKind; checked_on: string; until: string | null; note: string; checked_by: string };
export const checkNames: Record<CheckKind, string> = { identity: "ID seen", work: "Right to work", guardian: "Guardian’s consent", licence: "Child licence" };
/** Two of them are only asked for when the model is under 18. */
export const checksFor = (minor: boolean, noted: ModelCheck[]) => checkKinds.filter((kind) => minor || kind === "identity" || kind === "work" || noted.some((check) => check.kind === kind));
