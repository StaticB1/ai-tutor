import type { MetadataRoute } from "next";

// Lets a learner install AI Tutor on the phone's home screen. Colours are tokens.css values
// (--st-navy for the bar, --st-paper behind the splash): the manifest cannot read CSS variables.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "AI Tutor",
    short_name: "AI Tutor",
    description: "A tutor for every school subject that gives hints, not answers. Works with little or no data once opened.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FFFFFF",
    theme_color: "#143466",
    categories: ["education"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
