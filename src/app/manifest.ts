import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Monokrom Coffee Space POS",
    short_name: "Monokrom",
    description:
      "Sistem Kasir & Dashboard Analitik Monokrom Coffee Space, Jl. Perwira No. 7 Cilacap.",
    start_url: "/",
    display: "standalone",
    background_color: "#0e1017",
    theme_color: "#0e1017",
    orientation: "any",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
