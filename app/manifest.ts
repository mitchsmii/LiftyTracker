import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Beat Last",
    short_name: "Beat Last",
    description: "Lifts, food, weight, photos, scripture, and prayer.",
    start_url: "/",
    display: "standalone",
    background_color: "#141610",
    theme_color: "#141610",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
