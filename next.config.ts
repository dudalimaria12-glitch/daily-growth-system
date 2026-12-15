import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

// O Duda OS é um app 100% autenticado: toda tela depende da sessão da usuária.
// Por isso deixamos o cache de componentes desligado e cada página é
// renderizada a pedido, o que mantém o código simples e previsível.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            // Microfone liberado só para o próprio site (gravação de ideias).
            value: "camera=(), microphone=(self), geolocation=()",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;

// Permite usar os recursos da Cloudflare (bindings) no `next dev`.
// Só no dev: a IA (binding AI) é remota e não deve ser aberta durante o build.
if (process.env.NODE_ENV === "development") initOpenNextCloudflareForDev();
