/** The pages of a model's own area, in the order they show. Pay is only there when the agency shows it. */
export const places = [
  { path: "", name: "Home" },
  { path: "work", name: "Work" },
  { path: "messages", name: "Messages" },
  { path: "training", name: "Training" },
  { path: "calendar", name: "Calendar" },
  { path: "hours", name: "Hours" },
  { path: "pay", name: "Pay" },
  { path: "profile", name: "Profile" },
  { path: "costs", name: "Costs" },
  { path: "files", name: "Files" },
] as const;
