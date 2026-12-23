import type { Role } from "./types";

/** read: look. write: change everyday records. money: see and change fees, quotes and invoices. manage: people, roles and settings. */
export type Permission = "read" | "write" | "money" | "manage";

const allowed: Record<Role, readonly Permission[]> = {
  owner: ["read", "write", "money", "manage"],
  manager: ["read", "write", "money", "manage"],
  booker: ["read", "write"],
  viewer: ["read"],
};
export const can = (role: Role, permission: Permission) => allowed[role].includes(permission);
export const roleNames: Record<Role, string> = { owner: "Owner", manager: "Manager", booker: "Booker", viewer: "Viewer" };
