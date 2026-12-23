import type { MetadataRoute } from "next";

/** Lets someone add the studio to their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Agency Studio", short_name: "Studio", start_url: "/studio", scope: "/", display: "standalone", background_color: "#131313", theme_color: "#131313", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }] };
}
