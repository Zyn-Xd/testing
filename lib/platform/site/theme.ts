import type { Theme } from "./types";

/** `soft` is quieter text, `card` a tinted background, `accent` a fill with `onAccent` words on it. */
export type Colours = { page: string; ink: string; soft: string; line: string; card: string; accent: string; onAccent: string };
type Set = Omit<Colours, "onAccent">;

export const colourSets: Record<string, { name: string; alwaysDark?: true; light: Set; dark: Set }> = {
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
  night: {
    name: "Always dark", alwaysDark: true,
    light: { page: "#0d0d0d", ink: "#f5f5f5", soft: "#ababab", line: "#363636", card: "#1a1a1a", accent: "#f5f5f5" },
    dark: { page: "#0d0d0d", ink: "#f5f5f5", soft: "#ababab", line: "#363636", card: "#1a1a1a", accent: "#f5f5f5" },
  },
  blush: {
    name: "Pink and red",
    light: { page: "#fbd3d9", ink: "#2a0a10", soft: "#6b3540", line: "#e5aeb7", card: "#f6c0c9", accent: "#c4122f" },
    dark: { page: "#1f0a0e", ink: "#fde8eb", soft: "#d3a9b1", line: "#4d2730", card: "#2e1218", accent: "#ff7d8e" },
  },
  cobalt: {
    name: "Cobalt",
    light: { page: "#ffffff", ink: "#0b1140", soft: "#4a5080", line: "#cfd3ee", card: "#eceefb", accent: "#1d2fd6" },
    dark: { page: "#0a0e33", ink: "#eef0ff", soft: "#aab1dd", line: "#2c3370", card: "#141a4a", accent: "#a9b4ff" },
  },
  butter: {
    name: "Yellow",
    light: { page: "#ffe680", ink: "#241c00", soft: "#5c4e10", line: "#dcc25a", card: "#ffdc55", accent: "#241c00" },
    dark: { page: "#1a1603", ink: "#fff4c4", soft: "#c4b67c", line: "#443b16", card: "#272108", accent: "#ffd83d" },
  },
  clay: {
    name: "Clay",
    light: { page: "#fdf6f3", ink: "#32160c", soft: "#76503f", line: "#e8d0c5", card: "#f7e4db", accent: "#b0431b" },
    dark: { page: "#1a0f0a", ink: "#fceee7", soft: "#cbaa9b", line: "#4a2f24", card: "#271811", accent: "#f59a72" },
  },
};

const hanken = '"Hanken Grotesk",system-ui,sans-serif';
type Lettering = { name: string; family: string; file: string; weight: number; line: number; space: string; h1: [large: string, calm: string]; h2: [large: string, calm: string] };
/** The headings a site can have. The fonts are set up in app/globals.css. */
export const lettering: Record<Theme["type"], Lettering> = {
  display: { name: "Tall and heavy", family: '"Darker Grotesque","Arial Narrow",sans-serif', file: "darker-grotesque", weight: 800, line: 0.86, space: "-.02em", h1: ["clamp(60px,13vw,210px)", "clamp(60px,9vw,132px)"], h2: ["clamp(44px,7vw,96px)", "clamp(44px,5vw,68px)"] },
  wide: { name: "Wide", family: '"Archivo Wide","Arial Black",sans-serif', file: "archivo-wide", weight: 700, line: 0.92, space: "-.035em", h1: ["clamp(46px,10vw,164px)", "clamp(44px,7vw,104px)"], h2: ["clamp(38px,5.6vw,80px)", "clamp(36px,4vw,56px)"] },
  classic: { name: "Fashion magazine", family: '"Bodoni Moda",Didot,serif', file: "bodoni-moda", weight: 400, line: 0.98, space: "-.03em", h1: ["clamp(58px,12vw,196px)", "clamp(54px,8.4vw,124px)"], h2: ["clamp(44px,6.6vw,92px)", "clamp(42px,4.8vw,66px)"] },
  art: { name: "Arty", family: 'Syne,"Arial Black",sans-serif', file: "syne", weight: 700, line: 0.98, space: "-.03em", h1: ["clamp(52px,11vw,178px)", "clamp(48px,7.6vw,112px)"], h2: ["clamp(40px,6vw,84px)", "clamp(38px,4.4vw,60px)"] },
  plain: { name: "Plain", family: hanken, file: "hanken-grotesk", weight: 600, line: 1.02, space: "-.035em", h1: ["clamp(42px,9vw,140px)", "clamp(42px,6vw,88px)"], h2: ["clamp(32px,5vw,68px)", "clamp(32px,3.6vw,48px)"] },
};

const style = (name: string, colours: string, type: Theme["type"], size: Theme["size"], corners: Theme["corners"]) => ({ name, theme: { colours, accent: "", type, size, corners } satisfies Theme });
/** Whole looks to start from. Each part can still be changed. */
export const styles = [
  style("Runway", "gallery", "display", "large", "square"),
  style("Cover", "gallery", "classic", "large", "square"),
  style("After dark", "night", "wide", "large", "square"),
  style("Blush", "blush", "classic", "calm", "round"),
  style("Cobalt", "cobalt", "wide", "large", "square"),
  style("Pop", "butter", "art", "large", "round"),
  style("Clay", "clay", "art", "calm", "round"),
  style("Fresh", "leaf", "plain", "calm", "round"),
];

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
  const letters = lettering[theme.type] ?? lettering.display;
  const large = theme.size === "large" ? 0 : 1;
  const heading =
    `${letters.family === hanken ? "--font-display:var(--font-sans)" : `--font-display:${letters.family}`};--head-weight:${letters.weight};--head-line:${letters.line};--head-space:${letters.space};` +
    `--h1:${letters.h1[large]};--h2:${letters.h2[large]}`;
  return (
    `:root{--page:${both("page")};--ink:${both("ink")};--soft:${both("soft")};--line:${both("line")};--card:${both("card")};--accent:${both("accent")};--on-accent:${both("onAccent")};` +
    `--corner:${theme.corners === "round" ? "20px" : "0px"};--button-corner:${theme.corners === "round" ? "999px" : "0px"};${heading}${colourSets[theme.colours]?.alwaysDark ? ";color-scheme:dark" : ""}}`
  );
}
