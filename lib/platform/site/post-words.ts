/** A title as the end of an address: small letters without accents, numbers and single dashes. */
export const postSlug = (title: string) =>
  title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");

/** Where a post has got to, in words for the studio. */
export const postState = ({ state, publishOn }: { state: "draft" | "live"; publishOn: string }, today: string) => (state === "draft" ? "Draft" : publishOn > today ? "Waiting for its day" : "On the website");
