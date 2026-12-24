export const stages = ["spotted", "contacted", "meeting", "offered", "signed", "passed"] as const;
export type Stage = (typeof stages)[number];
export const stageNames: Record<Stage, string> = { spotted: "Spotted", contacted: "Contacted", meeting: "Meeting", offered: "Offered a place", signed: "Signed", passed: "Not going ahead" };
/** "Signed" isn't here: that happens by making them a model. */
export const movable = stages.filter((stage) => stage !== "signed");

export type Scouted = {
  id: string; name: string; email: string; phone: string; social: string; found_at: string; found_by: string; city: string; born_on: string | null; guardian_name: string; guardian_contact: string; notes: string;
  stage: Stage; next_on: string | null; next_what: string; model_id: string | null; created_at: number; updated_at: number;
};

/** The last birthday that makes someone 18 today is `adultBy`. Someone under 18 is only spoken to through a parent or guardian, so one has to be known first. */
export const needsGuardian = ({ born_on, guardian_name, guardian_contact }: Pick<Scouted, "born_on" | "guardian_name" | "guardian_contact">, stage: Stage, adultBy: string) =>
  stage !== "spotted" && stage !== "passed" && born_on !== null && born_on > adultBy && !(guardian_name && guardian_contact);
