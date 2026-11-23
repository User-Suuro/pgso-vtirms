import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* PGSO VTIRMS Config */
  allowedDevOrigins: [
    "godwin-1.porpoise-hadar.ts.net",
    "**.ts.net",
    "192.168.*.*",
    "10.*.*.*",
    "172.16.*.*",
  ],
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
