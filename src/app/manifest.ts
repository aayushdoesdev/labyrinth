import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Labyrinth",
    short_name: "Labyrinth",
    description: "My money: balance, what's coming up, and where it goes.",
    start_url: "/",
    display: "standalone",
    background_color: "#12110e",
    theme_color: "#12110e",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Passbook", url: "/activity" }, { name: "Plan", url: "/plan" }],
  }
}
