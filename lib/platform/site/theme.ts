import type { Theme } from "./types";

/** `soft` is quieter text, `card` a tinted background, `accent` a fill with `onAccent` words on it. */
export type Colours = { page: string; ink: string; soft: string; line: string; card: string; accent: string; onAccent: string };
type Set = Omit<Colours, "onAccent">;

export const colourSets: Record<string, { name: string; light: Set; dark: Set }> = {
  gallery: {
    name: "Black and white",
    light: { page: "#ffffff", ink: "#141414", soft: "#5c5c5c", line: "#d9d9d9", card: "#f2f2f2", accent: "#141414" },
    dark: { page: "#111111", ink: "#f4f4f4", soft: "#b0b0b0", line: "#3a3a3a", card: "#1d1d1d", accent: "#f4f4f4" },
  },
  coral: {
    name: "Coral and plum",
    light: { page: "#ffffff", ink: "#24101d", soft: "#6a5562", line: "#dccfd6", card: "#f7f1f4", accent: "#ef4b32" },
    dark: { page: "#170d14", ink: "#fbeff0", soft: "#c9b3bf", line: "#46323f", card: "#23151f", accent: "#ef4b32" },
  },
  sky: {
    name: "Blue",
    light: { page: "#f4f8fb", ink: "#0e2233", soft: "#4b6071", line: "#c8d7e2", card: "#e2edf5", accent: "#1f5fbf" },
    dark: { page: "#0c1721", ink: "#eaf3fa", soft: "#a5b9c8", line: "#2b3f50", card: "#14232f", accent: "#8fc3f0" },
  },
  leaf: {
    name: "Green",
    light: { page: "#f6f9f5", ink: "#14241b", soft: "#4f6156", line: "#cdd8cf", card: "#e5ede4", accent: "#1e6b45" },
    dark: { page: "#0e1712", ink: "#ecf4ee", soft: "#a9bbaf", line: "#2c3d33", card: "#17231c", accent: "#86d3a5" },
  },
  rose: {
    name: "Rose",
    light: { page: "#fff7f9", ink: "#35101f", soft: "#75505e", line: "#ecd0d9", card: "#fbe6ec", accent: "#b3194f" },
    dark: { page: "#1b0c12", ink: "#fdecf1", soft: "#cba9b5", line: "#4a2936", card: "#28131b", accent: "#ff8fb3" },
  },
};

export const isColour = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/.test(value);
const parts = (colour: string) => [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));

/** How bright a colour looks, from 0 to 1, as the accessibility guidelines (WCAG 2) define it. */
function brightness(colour: string) {
  const [r, g, b] = parts(colour).map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** The WCAG contrast between two colours, from 1 to 21. Words need 4.5, buttons and other shapes 3. */
export function contrast(a: string, b: string) {
  const [x, y] = [brightness(a), brightness(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** Black or white, whichever is easier to read on this colour. One of them always reaches 4.5. */
export const wordsOn = (colour: string) => (contrast(colour, "#000000") >= contrast(colour, "#ffffff") ? "#000000" : "#ffffff");

/** Moves a chosen colour towards black or white, only as far as it takes to stand out from the page. */
export function standOut(colour: string, page: string) {
  const target = parts(wordsOn(page));
  const from = parts(colour);
  for (let step = 0; step < 20; step++) {
    const mixed = `#${from.map((part, i) => Math.round(part + ((target[i] - part) * step) / 20).toString(16).padStart(2, "0")).join("")}`;
    if (contrast(mixed, page) >= 3) return mixed;
  }
  return wordsOn(page);
}

export function themeColours(theme: Pick<Theme, "colours" | "accent">): { light: Colours; dark: Colours } {
  const set = colourSets[theme.colours] ?? colourSets.gallery;
  const finish = (side: Set): Colours => {
    const accent = theme.accent ? standOut(theme.accent, side.page) : side.accent;
    return { ...side, accent, onAccent: wordsOn(accent) };
  };
  return { light: finish(set.light), dark: finish(set.dark) };
}

/** The styles that turn a theme on. Every value comes from this file or has passed isColour. */
export function themeCss(theme: Theme) {
  const { light, dark } = themeColours(theme);
  const both = (name: keyof Colours) => `light-dark(${light[name]},${dark[name]})`;
  const large = theme.size === "large";
  const heading =
    theme.type === "display"
      ? `--head-weight:800;--head-line:.86;--head-space:-.02em;--h1:clamp(60px,${large ? "13vw,210px" : "9vw,132px"});--h2:clamp(44px,${large ? "7vw,96px" : "5vw,68px"})`
      : `--font-display:var(--font-sans);--head-weight:600;--head-line:1.02;--head-space:-.035em;--h1:clamp(42px,${large ? "9vw,140px" : "6vw,88px"});--h2:clamp(32px,${large ? "5vw,68px" : "3.6vw,48px"})`;
  return (
    `:root{--page:${both("page")};--ink:${both("ink")};--soft:${both("soft")};--line:${both("line")};--card:${both("card")};--accent:${both("accent")};--on-accent:${both("onAccent")};` +
    `--corner:${theme.corners === "round" ? "20px" : "0px"};--button-corner:${theme.corners === "round" ? "999px" : "0px"};${heading}}`
  );
}
