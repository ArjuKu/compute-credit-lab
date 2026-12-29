import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // Dev writes to its own folder, so a production build never overwrites a running dev server.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  // Standalone output is only used by the Docker image; Vercel ignores it.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Trace files from the repo root so the shared @ccl/ui package is included.
  outputFileTracingRoot: path.join(__dirname, "../../"),
  transpilePackages: ["@ccl/ui"],
};

export default nextConfig;
