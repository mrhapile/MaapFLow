import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { draftInputSchema } from "@/lib/measurement/draft-schema";
import { createCaptureDraft, type CaptureStore, type StoredCapture } from "@/lib/measurement/capture-service";
import type { Json } from "@/lib/supabase/database.types";

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = draftInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid draft input.", details: parsed.error.flatten() }, { status: 422 });

  const store: CaptureStore = {
    async getRole(userId, projectId) {
      const { data } = await supabase.from("project_memberships").select("role").eq("project_id", projectId).eq("user_id", userId).maybeSingle();
      return data?.role ?? null;
    },
    async isAllowedContext(projectId, locationId, boqItemId) {
      const [{ data: location }, { data: link }] = await Promise.all([
        supabase.from("locations").select("id").eq("id", locationId).eq("project_id", projectId).maybeSingle(),
        supabase.from("location_boq_items").select("boq_item_id").eq("project_id", projectId).eq("location_id", locationId).eq("boq_item_id", boqItemId).maybeSingle()
      ]);
      return Boolean(location && link);
    },
    async getByKey(userId, key) {
      const { data } = await supabase.from("captures").select("id,user_id,project_id,location_id,boq_item_id,source,raw_transcript,extraction,idempotency_key,created_at").eq("user_id", userId).eq("idempotency_key", key).maybeSingle();
      return data as StoredCapture | null;
    },
    async insertCapture(record) {
      const { data, error } = await supabase.from("captures").insert({ ...record, extraction: record.extraction as unknown as Json }).select("id,user_id,project_id,location_id,boq_item_id,source,raw_transcript,extraction,idempotency_key,created_at").single();
      return { data: data as StoredCapture | null, errorCode: error?.code };
    }
  };
  const result = await createCaptureDraft(user.id, parsed.data, store);
  return NextResponse.json(result.body, { status: result.status });
}
