import { NextResponse } from "next/server";
import { fail, projectRole, uuid, workflowSession } from "@/lib/server/workflow";

export async function GET(request: Request) {
  const session = await workflowSession();
  if (session.failure) return session.failure;
  const params = new URL(request.url).searchParams;
  const projectId = params.get("projectId");
  const captureId = params.get("captureId");
  if (!uuid.safeParse(projectId).success || (captureId && !uuid.safeParse(captureId).success)) return fail("Select a valid project.", 422);
  const role = await projectRole(session, projectId!);
  if (!role || (!captureId && role !== "reviewer")) return fail("Access to the review queue is restricted.", 403);
  const page = Number(params.get("page") ?? "0");
  if (!Number.isSafeInteger(page) || page < 0 || page > 100000) return fail("Invalid review page.", 422);
  let query = session.supabase.from("measurement_revisions")
    .select("id, capture_id, revision, submitted_at, submitted_by, snapshot, review_events(decision,reason,actor_id,created_at), audit_events(id,action,actor_id,created_at)")
    .eq("project_id", projectId!).order("submitted_at", { ascending: false }).order("id");
  if (captureId) query = query.eq("capture_id", captureId);
  if (!captureId && params.get("status") !== "all") query = query.is("review_events", null);
  const { data, error } = await query.range(page * 25, page * 25 + 25);
  if (error?.code === "PGRST205" || error?.code === "42P01") return fail("The review and export migration has not been applied.", 503);
  if (error) return fail("Could not load revisions.", 500);
  return NextResponse.json({ revisions: data.slice(0, 25), hasMore: data.length > 25, userId: session.user.id });
}
