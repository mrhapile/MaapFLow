import { z } from "zod";
import { approvedCsv, exportLine } from "@/lib/measurement/csv";
import { fail, uuid, workflowSession } from "@/lib/server/workflow";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await workflowSession();
  if (session.failure) return session.failure;
  const { id } = await params;
  if (!uuid.safeParse(id).success) return fail("Export not found.", 404);
  const { data, error } = await session.supabase.from("export_lines").select("snapshot").eq("export_id", id).order("position").limit(1000);
  if (error) return fail("Could not load export.", 500);
  if (!data.length) return fail("Export not found.", 404);
  const parsed = z.array(exportLine).safeParse(data.map((row) => row.snapshot));
  if (!parsed.success) return fail("Invalid export snapshot.", 500);
  return new Response(approvedCsv(parsed.data), { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="maapflow-${id}.csv"`,
    "Cache-Control": "private, no-store"
  } });
}
