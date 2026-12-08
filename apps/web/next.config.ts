import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ahm/domain", "@ahm/adapters"],
  // So Vercel serverless functions can read repo-root /data JSON files.
  outputFileTracingRoot: path.join(__dirname, "../.."),
  outputFileTracingIncludes: {
    "/*": ["../../data/**/*"],
  },
};

export default nextConfig;
