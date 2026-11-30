import { defineConfig } from "@playwright/test";

const demo = process.env.MAAPFLOW_DEMO === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: demo ? "demo.spec.ts" : "capture.spec.ts",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3100" },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/login",
    reuseExistingServer: false,
    env: {
      SPEECH_PROVIDER: "", LLM_PROVIDER: "",
      ...(demo ? { MAAPFLOW_DEMO: "1", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "" } : {})
    }
  }
});
