import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Duda OS",
    short_name: "Duda OS",
    description: "Central pessoal de organização da vida.",
    lang: "pt-BR",
    start_url: "/hoje",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f6f2ec",
    theme_color: "#8c2f5a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Hoje", url: "/hoje" },
      { name: "Inbox", url: "/inbox" },
      { name: "Falar afazeres", url: "/afazeres?gravar=1" },
      { name: "Gravar ideia", url: "/ideias?gravar=1" },
    ],
  };
}
