import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig = (phase: string): NextConfig => {
  if (phase !== PHASE_DEVELOPMENT_SERVER) return { reactStrictMode: true, distDir: ".next" };
  const distDir = process.env.MAAPFLOW_DEMO === "1" ? ".next-demo-dev" : ".next-dev";
  return { reactStrictMode: true, distDir };
};
export default nextConfig;
