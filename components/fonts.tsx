import { preload } from "react-dom";

/** Fetches the fonts a page opens with early, so its words don't change shape while it loads. */
export function Fonts({ files }: { files: readonly string[] }) {
  for (const file of files) preload(`/fonts/${file}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "" });
  return null;
}
export const studioFonts = ["archivo-wide", "instrument-sans"];
