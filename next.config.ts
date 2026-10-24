import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* PGSO VTIRMS Config */
  allowedDevOrigins: ['godwin-1.porpoise-hadar.ts.net'],
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
    optimizePackageImports: ["@phosphor-icons/react", "lucide-react"],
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
