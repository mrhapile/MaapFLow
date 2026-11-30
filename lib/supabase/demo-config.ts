import { getSupabasePublicConfig } from "./config";

export function isDemoAvailable() {
  if (process.env.NODE_ENV === "development") return true;
  return process.env.MAAPFLOW_DEMO === "1" && !getSupabasePublicConfig();
}
