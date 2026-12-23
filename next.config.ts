import type { NextConfig } from "next";

const everywhere = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];
/** Pages with someone's work on them: no other site may frame them, nothing is loaded from elsewhere, and nothing is kept on a shared computer. */
const privatePage = [
  { key: "X-Robots-Tag", value: "noindex" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cache-Control", value: "no-store" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'none'",
      `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`, // The framework starts the page with inline scripts, and React's developer tools need eval.
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self'",
      "img-src 'self' data:",
      "connect-src 'self'",
      "manifest-src 'self'",
      "form-action 'self'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
];

const config: NextConfig = {
  headers: async () => [
    { source: "/:path*", headers: everywhere },
    ...["/admin", "/studio", "/studio/:path*", "/account", "/enter", "/join", "/recover", "/s/:path*"].map((source) => ({ source, headers: privatePage })),
  ],
};
export default config;
