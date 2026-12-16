import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "172.20.10.*",
    "192.168.*.*",
    "10.*.*.*",
    "127.0.0.1",
    "localhost",
  ],
  ...(process.platform === "win32"
    ? {
        experimental: {
          turbopackPluginRuntimeStrategy: "forceWorkerThreads",
        },
      }
    : {}),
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
