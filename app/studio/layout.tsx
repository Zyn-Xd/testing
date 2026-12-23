import type { ReactNode } from "react";
import { Fonts, studioFonts } from "@/components/fonts";
import "@/components/studio/studio.css";

/** Gives these pages the studio's colours and type. */
export default function Layout({ children }: { children: ReactNode }) {
  return <div className="studio min-h-svh"><Fonts files={studioFonts} />{children}</div>;
}
