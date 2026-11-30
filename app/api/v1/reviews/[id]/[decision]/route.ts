import { z } from "zod";
import { change, fail, projectRole, uuid, workflowSession } from "@/lib/server/workflow";

export async function POST(request: Request, { params }: { params: Promise<{ id: string; decision: string }> }) {
  const session = await workflowSession();
  if (session.failure) return session.failure;
  const { id, decision } = await params;
  if (!uuid.safeParse(id).success || !["approve", "return"].includes(decision)) return fail("Review action not found.", 404);
  const reason = decision === "return"
    ? z.object({ reason: z.string().trim().min(1).max(1000) }).strict().safeParse(await request.json().catch(() => null))
    : null;
  if (reason && !reason.success) return fail("Enter a return reason of 1 to 1,000 characters.", 422);
  const { data, error } = await session.supabase.from("measurement_revisions").select("project_id, submitted_by").eq("id", id).maybeSingle();
  if (error) return fail("Could not load the revision.", 500);
  if (!data || data.submitted_by === session.user.id || await projectRole(session, data.project_id) !== "reviewer") {
    return fail("Only an independent reviewer assigned to this project can decide.", 403);
  }
  return change(session, decision === "approve" ? "approved" : "returned", { id, reason: reason?.data.reason });
}
