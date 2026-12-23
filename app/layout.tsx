import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { visitorLang } from "@/lib/server/site";
import "./globals.css";

export const metadata: Metadata = { title: "Agency Studio", icons: { icon: { url: "/icon.svg", type: "image/svg+xml" } }, manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#131313" }] };

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={await visitorLang()}>
      <head>
        <link rel="preload" href="/fonts/uicons.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body>{children}</body>
    </html>
  );
}
