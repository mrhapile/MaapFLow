import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from "next/constants";
import { expect, it, vi } from "vitest";
import nextConfig from "../next.config";

it("isolates development chunks while keeping production build and start on the same output", () => {
  expect(nextConfig(PHASE_DEVELOPMENT_SERVER).distDir).not.toBe(nextConfig(PHASE_PRODUCTION_BUILD).distDir);
  expect(nextConfig(PHASE_PRODUCTION_SERVER).distDir).toBe(nextConfig(PHASE_PRODUCTION_BUILD).distDir);
});

it("separates local demo output from signed-in development without changing production output", () => {
  try {
    vi.stubEnv("MAAPFLOW_DEMO", "");
    const signedInOutput = nextConfig(PHASE_DEVELOPMENT_SERVER).distDir;
    vi.stubEnv("MAAPFLOW_DEMO", "1");
    expect(nextConfig(PHASE_DEVELOPMENT_SERVER).distDir).not.toBe(signedInOutput);
    expect(nextConfig(PHASE_PRODUCTION_BUILD).distDir).toBe(".next");
    expect(nextConfig(PHASE_PRODUCTION_SERVER).distDir).toBe(".next");
  } finally {
    vi.unstubAllEnvs();
  }
});
