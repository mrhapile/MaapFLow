import { getSupabasePublicConfig } from "./config";

export function isDemoAvailable() {
  return process.env.MAAPFLOW_DEMO === "1" && !getSupabasePublicConfig();
}
