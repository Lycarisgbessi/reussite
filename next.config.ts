import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Pragma', value: 'no-cache' },
          { key: 'Expires', value: '0' },
        ],
      },
    ];
  },
  // Pas de output:"standalone" : inutile sur Vercel et, avec Next 16 +
  // Turbopack, produisait un déploiement sans table de routage (404 sur
  // toutes les routes, fonctions jamais invoquées).
  // Binaires natifs / gros modules côté serveur uniquement
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist"],
  // Le « fake worker » Node de pdf.js est importé au runtime par
  // chemin absolu : il doit exister dans le bundle des fonctions.
  outputFileTracingIncludes: {
    "/api/admin/**": ["./node_modules/pdfjs-dist/legacy/build/**"],
  },
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
