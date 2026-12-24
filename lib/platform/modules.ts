import type { Permission } from "./permissions";

export type ModuleIcon = "home" | "todo" | "calendar" | "people" | "model" | "casting" | "money" | "contract" | "report" | "site" | "team" | "help" | "bed" | "search" | "camera" | "clock" | "inbox" | "book";
export type Module = { path: string; name: string; needs: Permission; ready: boolean; group: "" | "Work" | "Business" | "Workspace"; icon: ModuleIcon };

/** Every part of the studio, in menu order. `ready` turns on the menu link once its page exists. */
export const modules: Module[] = [
  { path: "", name: "Home", needs: "read", ready: true, group: "", icon: "home" },
  { path: "todo", name: "To do", needs: "read", ready: true, group: "", icon: "todo" },
  { path: "inbox", name: "Inbox", needs: "write", ready: true, group: "", icon: "inbox" },
  { path: "bookings", name: "Bookings", needs: "read", ready: true, group: "Work", icon: "calendar" },
  { path: "castings", name: "Castings", needs: "read", ready: true, group: "Work", icon: "casting" },
  { path: "models", name: "Models", needs: "read", ready: true, group: "Work", icon: "model" },
  { path: "training", name: "Training", needs: "read", ready: true, group: "Work", icon: "book" },
  { path: "clients", name: "Clients", needs: "read", ready: true, group: "Work", icon: "people" },
  { path: "appointments", name: "Appointments", needs: "read", ready: true, group: "Work", icon: "clock" },
  { path: "scouting", name: "Scouting", needs: "write", ready: true, group: "Work", icon: "search" },
  { path: "tests", name: "Test shoots", needs: "read", ready: true, group: "Work", icon: "camera" },
  { path: "apartments", name: "Apartments", needs: "read", ready: true, group: "Work", icon: "bed" },
  { path: "money", name: "Money", needs: "money", ready: true, group: "Business", icon: "money" },
  { path: "contracts", name: "Contracts", needs: "read", ready: true, group: "Business", icon: "contract" },
  { path: "reports", name: "Reports", needs: "money", ready: true, group: "Business", icon: "report" },
  { path: "site", name: "Website", needs: "manage", ready: true, group: "Workspace", icon: "site" },
  { path: "team", name: "Team", needs: "read", ready: true, group: "Workspace", icon: "team" },
  { path: "help", name: "Help", needs: "read", ready: true, group: "Workspace", icon: "help" },
];
