import type { Role } from "../types";

/** Who may do what to whom. Each `whyNot` answers with a reason that is safe to show, or null when it's allowed. */
export type Person = { id: string; role: Role };

export const roles: Role[] = ["viewer", "booker", "manager", "owner"];
export const roleNotes: Record<Role, string> = {
  viewer: "Can look, but not change anything or see money.",
  booker: "Can change everyday records, but not see money.",
  manager: "Can do everything except delete the workspace or change its owners.",
  owner: "Can do everything, including deleting the workspace.",
};

const rank = (role: Role) => roles.indexOf(role);
const LAST = "A workspace needs an owner. Make someone else an owner first.";
const NOT_YOURS = "Your role doesn’t allow that.";
const OWNERS_ONLY = "Only an owner can do that.";

export const mayGive = (actor: Role, role: Role) => actor === "owner" || (actor === "manager" && role !== "owner");
export const rolesToGive = (actor: Role) => roles.filter((role) => mayGive(actor, role));

/** `owners` is how many owners the workspace has now. */
export function whyNotChange(actor: Person, target: Person, to: Role, owners: number): string | null {
  if (!mayGive(actor.role, "viewer")) return NOT_YOURS;
  if (actor.id === target.id && rank(to) > rank(target.role)) return "You can’t raise your own role.";
  if (!mayGive(actor.role, target.role) || !mayGive(actor.role, to)) return OWNERS_ONLY;
  if (target.role === to) return "They already have that role.";
  return target.role === "owner" && owners < 2 ? LAST : null;
}

/** Anyone can leave. Removing someone else needs the right to have given them their role. */
export function whyNotRemove(actor: Person, target: Person, owners: number): string | null {
  if (actor.id !== target.id) {
    if (!mayGive(actor.role, "viewer")) return NOT_YOURS;
    if (!mayGive(actor.role, target.role)) return OWNERS_ONLY;
  }
  return target.role === "owner" && owners < 2 ? LAST : null;
}

export function whyNotHandOver(actor: Person, target: Person): string | null {
  if (actor.role !== "owner") return OWNERS_ONLY;
  if (actor.id === target.id) return "Choose someone else.";
  return target.role === "owner" ? "They’re already an owner. You can lower your own role instead." : null;
}
