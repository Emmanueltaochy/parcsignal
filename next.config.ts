import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // sharp, Playwright et Prisma restent côté serveur, non empaquetés.
  serverExternalPackages: ["sharp", "playwright", "pg"],
  poweredByHeader: false,
};

export default nextConfig;
