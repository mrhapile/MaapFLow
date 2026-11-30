import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD, PHASE_PRODUCTION_SERVER } from "next/constants";
import { expect, it } from "vitest";
import nextConfig from "../next.config";

it("isolates development chunks while keeping production build and start on the same output", () => {
  expect(nextConfig(PHASE_DEVELOPMENT_SERVER).distDir).not.toBe(nextConfig(PHASE_PRODUCTION_BUILD).distDir);
  expect(nextConfig(PHASE_PRODUCTION_SERVER).distDir).toBe(nextConfig(PHASE_PRODUCTION_BUILD).distDir);
});
