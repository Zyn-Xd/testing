import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { visitorLang } from "@/lib/server/site";
import "./globals.css";

export const metadata: Metadata = { title: "Model portfolio" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ef4b32" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={await visitorLang()}>
      <head>
        <link rel="preload" href="/fonts/darker-grotesque.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/hanken-grotesk.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/uicons.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body>{children}</body>
    </html>
  );
}
