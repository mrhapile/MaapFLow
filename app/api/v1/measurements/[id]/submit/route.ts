import { z } from "zod";
import { assessRow } from "@/lib/server/assess-capture";
import { assessDraft, readCorrections } from "@/lib/measurement/intelligence";
import { change, fail, projectRole, uuid, workflowSession } from "@/lib/server/workflow";

const submission = z.object({ version: z.number().int().nonnegative().max(2147483647), key: uuid }).strict();

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await workflowSession();
  if (session.failure) return session.failure;
  const { id } = await params;
  const input = submission.safeParse(await request.json().catch(() => null));
  if (!uuid.safeParse(id).success || !input.success) return fail("Invalid submission.", 422);
  const { data: row, error } = await session.supabase.from("captures").select("*").eq("id", id).maybeSingle();
  if (error) return fail("Could not load the draft.", 500);
  if (!row || row.user_id !== session.user.id || await projectRole(session, row.project_id) !== "engineer") {
    return fail("Only the assigned engineer who owns this draft can submit it.", 403);
  }
  // Stale requests still reach the transaction so a successful retry can return its original revision.
  let exact: string | null = null;
  if (row.draft_version === input.data.version) {
    try {
      const assessment = assessDraft(assessRow(row), readCorrections(row.corrections), row.confirmation_requested);
      if (assessment.confirmed) exact = assessment.quantity?.exact ?? null;
    } catch {
      return fail("Draft contains invalid saved inputs.", 422);
    }
  }
  return change(session, "submit", { id, ...input.data, exact });
}
