import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  poweredByHeader: false,
  serverExternalPackages: ["web-push", "nodemailer", "mongoose"],
  images: {
    unoptimized: true,
  },
  webpack: (config, { nextRuntime }) => {
    if (nextRuntime === "edge") {
      config.resolve = config.resolve || {};
      config.resolve.alias = {
        ...config.resolve.alias,
        [path.resolve(process.cwd(), "src/lib/scheduler/start")]: false,
        [path.resolve(process.cwd(), "src/lib/scheduler/start.ts")]: false,
        "web-push": false,
        nodemailer: false,
        mongoose: false,
      };
    }
    return config;
  },
};

export default nextConfig;
