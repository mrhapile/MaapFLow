import type { SupabaseClient } from "@supabase/supabase-js";
import type { CaptureStore, StoredCapture } from "../measurement/capture-service";
import { createLlmExtractionAdapter } from "../providers/llm";
import type { Database, Json } from "../supabase/database.types";

export function captureStore(supabase: SupabaseClient<Database>): CaptureStore {
  return {
    async getRole(userId, projectId) {
      const { data } = await supabase.from("project_memberships").select("role").eq("project_id", projectId).eq("user_id", userId).maybeSingle();
      return data?.role ?? null;
    },
    async isAllowedContext(projectId, locationId, boqItemId) {
      const { data } = await supabase.from("location_boq_items").select("boq_item_id")
        .eq("project_id", projectId).eq("location_id", locationId).eq("boq_item_id", boqItemId).maybeSingle();
      return Boolean(data);
    },
    async getByKey(userId, key) {
      const { data } = await supabase.from("captures").select("*").eq("user_id", userId).eq("idempotency_key", key).maybeSingle();
      return data as StoredCapture | null;
    },
    async insertCapture(record) {
      const { data, error } = await supabase.from("captures")
        .insert({ ...record, extraction: record.extraction as unknown as Json })
        .select("*").single();
      return { data: data as StoredCapture | null, errorCode: error?.code };
    }
  };
}


export async function takeCaptureQuota(supabase: SupabaseClient<Database>, bucket: "draft" | "speech" | "extraction") {
  const { data } = await supabase.rpc("take_capture_quota", { request_bucket: bucket });
  return data === true;
}

export function meteredExtraction(supabase: SupabaseClient<Database>) {
  const adapter = createLlmExtractionAdapter();
  return {
    enabled: adapter.enabled,
    async propose(transcript: string) {
      if (!await takeCaptureQuota(supabase, "extraction")) throw new Error("Extraction quota unavailable.");
      return adapter.propose(transcript);
    }
  };
}
