import type { NextConfig } from "next";
// LEGACY: páginas que ainda são o HTML antigo (public/<id>.html). PORTED: já reescritas.
import { LEGACY, PORTED } from "./src/lib/pages";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      // Antigo "Mapa tático": editar uma tática vai para a tela de jogada; o resto, para a Mesa tática.
      { source: "/tatico", has: [{ type: "query", key: "t" }], destination: "/livro/desenhar", permanent: false },
      { source: "/tatico", destination: "/mesa", permanent: false },
      { source: "/tatico.html", destination: "/mesa", permanent: false },
      { source: "/index.html", destination: "/", permanent: true },
      ...PORTED.map((p) => ({ source: `/${p}.html`, destination: `/${p}`, permanent: true })),
      ...LEGACY.map((p) => ({ source: `/${p}.html`, destination: `/${p}`, permanent: true })),
    ];
  },
  async rewrites() {
    return LEGACY.map((p) => ({ source: `/${p}`, destination: `/${p}.html` }));
  },
  async headers() {
    return [
      // Dados das demos e reservas JSON: sempre conferir a versão nova.
      { source: "/data/:path*", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      { source: "/assets/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=3600" }] },
    ];
  },
};

export default nextConfig;
