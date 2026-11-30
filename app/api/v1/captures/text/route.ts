import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { draftInputSchema } from "@/lib/measurement/draft-schema";
import { createCaptureDraft } from "@/lib/measurement/capture-service";
import { captureStore, meteredExtraction, takeCaptureQuota } from "@/lib/server/capture-store";

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  const parsed = draftInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid draft input.", details: parsed.error.flatten() }, { status: 422 });

  const result = await createCaptureDraft(user.id, parsed.data, captureStore(supabase), {
    adapter: meteredExtraction(supabase), admit: () => takeCaptureQuota(supabase, "draft")
  });
  return NextResponse.json(result.body, { status: result.status });
}
