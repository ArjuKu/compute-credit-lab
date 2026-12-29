import type { NextConfig } from "next";

// Fully static: `next build` writes plain HTML to out/, so the article costs no server compute.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  images: { unoptimized: true },
  transpilePackages: ["@ccl/ui"],
};

export default nextConfig;
