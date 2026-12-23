import type { ReactNode } from "react";
import "@/components/studio/studio.css";

/** Gives these pages the studio's colours and type. */
export default function Layout({ children }: { children: ReactNode }) {
  return <div className="studio min-h-svh">{children}</div>;
}
