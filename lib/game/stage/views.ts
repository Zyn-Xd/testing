/* Where the camera can stand. It's apart from the stage so that the page can name the views before any 3D has loaded. */

export type Shot = { from: readonly [number, number, number]; at: readonly [number, number, number]; fov: number };
/** Close views for the dressing room. Heights are for someone 1.76 m tall. */
export const views = {
  all: { from: [0, 1.15, 5.9], at: [0, 0.9, 0], fov: 20.5 }, face: { from: [0, 1.62, 2.5], at: [0, 1.58, 0], fov: 15 }, top: { from: [0, 1.35, 3.6], at: [0, 1.27, 0], fov: 18 },
  legs: { from: [0, 0.75, 4.2], at: [0, 0.55, 0], fov: 18 }, feet: { from: [0.5, 0.62, 2.5], at: [0, 0.12, 0.02], fov: 16 },
} as const satisfies Record<string, Shot>;
export type View = keyof typeof views;
export const viewNames: Record<View, string> = { all: "All", face: "Face", top: "Top", legs: "Legs", feet: "Shoes" };
