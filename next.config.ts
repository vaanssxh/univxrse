import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: false,
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Allow LAN development origins (Turbopack network IP)
  // Uses dynamic detection from Turbopack's network URL
  allowedDevOrigins: process.env.NEXT_PUBLIC_DEV_ORIGINS
    ? process.env.NEXT_PUBLIC_DEV_ORIGINS.split(",").map((o) => o.trim())
    : ["http://localhost:3000", "http://127.0.0.1:3000"],
};

export default nextConfig;

import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());
