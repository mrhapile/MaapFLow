import { NextResponse } from "next/server";
import { z } from "zod";
import { exportLine } from "@/lib/measurement/csv";
import { change, fail, projectRole, uuid, workflowSession } from "@/lib/server/workflow";

export async function GET(request: Request) {
  const session = await workflowSession();
  if (session.failure) return session.failure;
  const project = uuid.safeParse(new URL(request.url).searchParams.get("projectId"));
  if (!project.success) return fail("Select a project.", 422);
  if (await projectRole(session, project.data) !== "reviewer") return fail("Only assigned reviewers can export.", 403);
  const rows = [];
  for (let start = 0; start <= 1000; start += 250) {
    const { data, error } = await session.supabase.from("measurement_revisions")
      .select("id, revision, snapshot, submitted_at, review_events!inner(created_at)")
      .eq("project_id", project.data).eq("review_events.decision", "approved")
      .order("submitted_at").order("id").range(start, start + 249);
    if (error) return fail("Could not load approved revisions.", 500);
    rows.push(...data.map(({ review_events, ...row }) => ({ ...row, approved_at: review_events.created_at })));
    if (rows.length > 1000) return fail("Project exceeds the 1,000-row export limit.", 422);
    if (data.length < 250) break;
  }
  const lines = z.array(exportLine).safeParse(rows);
  if (!lines.success) return fail("Invalid approved snapshot.", 500);
  return NextResponse.json({ lines: lines.data });
}

export async function POST(request: Request) {
  const session = await workflowSession();
  if (session.failure) return session.failure;
  const input = z.object({ id: uuid, key: uuid, ids: z.array(uuid).min(1).max(1000) }).strict().safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("Preview approved revisions before exporting.", 422);
  if (await projectRole(session, input.data.id) !== "reviewer") return fail("Only assigned reviewers can export.", 403);
  return change(session, "export", input.data);
}
