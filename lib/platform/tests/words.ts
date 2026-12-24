export const crafts = ["photographer", "film", "make-up", "hair", "styling", "studio", "other"] as const;
export type Craft = (typeof crafts)[number];
export const craftNames: Record<Craft, string> = { photographer: "Photographer", film: "Film maker", "make-up": "Make-up", hair: "Hair", styling: "Styling", studio: "Studio", other: "Something else" };
export const shootStates = ["planned", "done", "cancelled"] as const;
export type ShootState = (typeof shootStates)[number];
export const shootNames: Record<ShootState, string> = { planned: "Planned", done: "Done", cancelled: "Cancelled" };

/** Contact details are only there for people who can change records. */
export type Creative = { id: string; name: string; craft: Craft; link: string; city: string; email?: string; phone?: string; notes?: string; shoots: number };
export type ShootFields = { title: string; status: ShootState; day: string; call_time: string; place: string; use_agreed: string; chaperone: string; for_models: string; notes: string; pictures_due: string | null; pictures_in: string | null };
export type ShootPerson = { id: string; name: string; craft: Craft };
export type Shoot = ShootFields & { id: string; models: { id: string; name: string; minor: boolean }[]; people: ShootPerson[] };

/** What should be sorted out before a test goes ahead. */
export function stillOpen({ status, use_agreed, chaperone, models, people }: Pick<Shoot, "status" | "use_agreed" | "chaperone" | "models" | "people">) {
  if (status !== "planned") return [];
  return [
    models.length === 0 && "No model chosen yet",
    people.length === 0 && "Nobody is down to take the pictures",
    !use_agreed && "How the pictures can be used isn’t settled",
    models.some(({ minor }) => minor) && !chaperone && "Someone is under 18, and nobody is down to go with them",
  ].filter((line): line is string => Boolean(line));
}
