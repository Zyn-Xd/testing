import type { Permission } from "../permissions";

/**
 * Notifications someone can turn off. Things meant for one person, such as a task, a mention or a new role, and announcements always arrive.
 * `needs` is who gets that kind at all, so nobody is offered a choice about something they are never sent.
 */
export const noticeKinds = {
  answers: { name: "Answers from models", words: "When a model says whether they can do a job or come to a casting.", needs: "write" },
  dates: { name: "Models’ dates", words: "When a model adds or takes off days on their own page.", needs: "write" },
  hours: { name: "Hours from models", words: "When a model sends the hours they worked.", needs: "write" },
  applications: { name: "Applications", words: "When someone applies to join from your website.", needs: "write" },
  talks: { name: "Messages", words: "When a model or client writes to you from their account.", needs: "write" },
  training: { name: "Training", words: "When a model finishes a guide or adds a note to their plan.", needs: "write" },
  joins: { name: "New people in the team", words: "When someone you invited joins.", needs: "manage" },
} as const satisfies Record<string, { name: string; words: string; needs: Permission }>;
export type NoticeKind = keyof typeof noticeKinds;
export const kindNames = Object.keys(noticeKinds) as NoticeKind[];
