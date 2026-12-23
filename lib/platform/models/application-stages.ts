/* The steps an application goes through before someone says yes or no. */
export const applicationStages = ["", "shortlist", "meeting"] as const;
export type ApplicationStage = (typeof applicationStages)[number];
export const applicationStageNames: Record<ApplicationStage, string> = { "": "Not looked at", shortlist: "Shortlisted", meeting: "Meeting" };
