import { about, answer, readOnly } from "@/lib/platform/api/answer";

/** Says what a key can do, so someone setting up a tool can try it. */
export const GET = answer(about);
export { readOnly as DELETE, readOnly as PATCH, readOnly as POST, readOnly as PUT };
