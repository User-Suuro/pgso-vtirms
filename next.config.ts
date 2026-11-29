import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* PGSO VTIRMS Config */
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  allowedDevOrigins: [
    "godwin-1.porpoise-hadar.ts.net",
    "**.ts.net",
    "127.0.0.1",
    "localhost",
    "192.168.*.*",
    "10.*.*.*",
    "172.16.*.*",
  ],
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
    optimizePackageImports: ["@phosphor-icons/react", "lucide-react"],
    serverActions: {
      bodySizeLimit: "64mb",
    },
  },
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

};

export default nextConfig;
