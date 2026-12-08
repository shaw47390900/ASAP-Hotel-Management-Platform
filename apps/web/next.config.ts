import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@ahm/domain", "@ahm/adapters"],
};

export default nextConfig;
