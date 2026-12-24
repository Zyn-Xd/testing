export const whos = ["model", "guardian"] as const;
export type Who = (typeof whos)[number];
export const whoNames: Record<Who, string> = { model: "The model", guardian: "Their parent or guardian" };
