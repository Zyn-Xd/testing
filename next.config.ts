import type { NextConfig } from "next";

const everywhere = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];
const privatePage = [
  { key: "X-Robots-Tag", value: "noindex" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cache-Control", value: "no-store" },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'none'",
      "script-src 'self' 'unsafe-inline'", // The framework starts the page with inline scripts.
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self'",
      "img-src 'self'",
      "connect-src 'self'",
      "form-action 'self'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
    ].join("; "),
  },
];

const config: NextConfig = {
  headers: async () => [
    { source: "/:path*", headers: everywhere },
    { source: "/admin", headers: privatePage },
  ],
};
export default config;
