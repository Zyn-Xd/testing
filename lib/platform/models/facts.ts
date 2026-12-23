import { sizeText } from "../../format";
import type { Lang } from "../../types";
import { sizes } from "./rules";
import type { Measurements } from "./types";

const french: Record<string, string> = { height: "Taille", chest: "Poitrine", waist: "Tour de taille", hips: "Hanches", inseam: "Entrejambe", shoe: "Pointure (EU)" };

/** Measurements as names and values to print, leaving out any that are missing. */
export function measurementFacts(measurements: Measurements, lang: Lang = "en"): [name: string, value: string][] {
  const { hair, eyes } = measurements;
  return [
    ...sizes.flatMap(({ key, name }): [string, string][] => {
      const value = measurements[key];
      if (value === null) return [];
      return [[lang === "fr" ? french[key] : name, key === "shoe" ? String(value) : `${sizeText(value, "cm", lang)} / ${sizeText(value, "in", lang, name)}`]];
    }),
    ...(hair ? [[lang === "fr" ? "Cheveux" : "Hair", sizeText(hair, "cm", lang)] as [string, string]] : []),
    ...(eyes ? [[lang === "fr" ? "Yeux" : "Eyes", sizeText(eyes, "cm", lang)] as [string, string]] : []),
  ];
}
