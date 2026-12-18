import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // sharp, Playwright et Prisma restent côté serveur, non empaquetés.
  serverExternalPackages: ["sharp", "playwright", "pg"],
  poweredByHeader: false,
  // Photos des pages du site, envoyées depuis l'éditeur (redimensionnées côté serveur).
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
};

export default nextConfig;
