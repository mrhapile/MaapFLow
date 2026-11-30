import { assessRow, reviewedTranscript } from "@/lib/server/assess-capture";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/database.types";
import { assessDraft, draftMutationSchema, readCorrections, resolveCorrection } from "@/lib/measurement/intelligence";

type RouteContext = { params: Promise<{ id: string }> };
function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function draftResponse(row: Tables<"captures">, canEdit: boolean) {
  const extraction = assessRow(row);
  return NextResponse.json({
    id: row.id, source: row.source, transcript: row.raw_transcript, version: row.draft_version, canEdit,
    reviewedTranscript: reviewedTranscript(row),
    context: { projectId: row.project_id, locationId: row.location_id, boqItemId: row.boq_item_id },
    warnings: extraction.warnings,
    assessment: assessDraft(extraction, readCorrections(row.corrections), row.confirmation_requested)
  });
}

async function loadCapture(context: RouteContext) {
  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) return { failure: error("Draft not found.", 404) };
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { failure: error("Supabase is not configured.", 503) };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { failure: error("Authentication required.", 401) };
  const { data: row, error: readError } = await supabase.from("captures").select("*").eq("id", id).maybeSingle();
  if (readError) return { failure: error("Could not load draft.", 500) };
  if (!row) return { failure: error("Draft not found.", 404) };
  const { data: member } = await supabase.from("project_memberships").select("role")
    .eq("project_id", row.project_id).eq("user_id", user.id).maybeSingle();
  if (!member) return { failure: error("Draft not found.", 404) };
  const { data: latest, error: revisionError } = await supabase.from("measurement_revisions")
    .select("id, review_events(decision)").eq("capture_id", row.id).order("revision", { ascending: false }).limit(1).maybeSingle();
  if (revisionError && !["42P01", "PGRST205"].includes(revisionError.code)) return { failure: error("Could not load submission state.", 500) };
  const canEdit = (!latest || latest.review_events?.decision === "returned") && member.role === "engineer" && row.user_id === user.id && row.status === "draft";
  return { supabase, row, canEdit };
}

export async function GET(_request: Request, context: RouteContext) {
  const loaded = await loadCapture(context);
  if (loaded.failure) return loaded.failure;
  try {
    return draftResponse(loaded.row, loaded.canEdit);
  } catch {
    return error("Draft contains invalid saved inputs.", 422);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const loaded = await loadCapture(context);
  if (loaded.failure) return loaded.failure;
  const { row, canEdit, supabase } = loaded;
  if (!canEdit) return error("Only the assigned draft owner can edit this measurement.", 403);
  const parsed = draftMutationSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return error("Invalid draft change.", 422);

  let corrections;
  try {
    corrections = readCorrections(row.corrections);
  } catch {
    return error("Draft contains invalid saved inputs.", 422);
  }
  const extraction = assessRow(row);
  const confirming = parsed.data.action === "confirm";
  const correction = parsed.data.action === "correct" ? resolveCorrection(parsed.data.correction) : null;
  if (parsed.data.version !== row.draft_version) {
    const last = corrections.at(-1);
    // A network failure can hide a successful write. An identical immediately prior
    // correction is already applied, so return the current draft without appending it.
    if (correction && last && row.draft_version === parsed.data.version + 1 && !row.confirmation_requested &&
      last.name === correction.name && last.source === correction.source && last.value === correction.value &&
      last.unit === correction.unit && last.evidence === correction.evidence) return draftResponse(row, canEdit);
    return error("Draft changed. Reload it and try again.", 409);
  }
  if (parsed.data.action === "correct") {
    if (!correction) return error("Give one dimension with an explicit value and unit.", 422);
    if (corrections.length >= 100) return error("This draft has reached its correction limit. Start a new draft to make further changes.", 422);
    corrections.push(correction);
    const field = assessDraft(extraction, corrections, false).fields.find((item) => item.name === correction.name);
    if (field?.issue) return error(field.issue, 422);
  } else if (!assessDraft(extraction, corrections, false).quantity) {
    return error("Resolve all dimensions before confirming.", 422);
  } else if (row.confirmation_requested) {
    return draftResponse(row, canEdit);
  }

  const { data, error: updateError } = await supabase.from("captures")
    .update({ corrections, confirmation_requested: confirming })
    .eq("id", row.id).eq("draft_version", row.draft_version).select("*").maybeSingle();
  if (updateError?.code === "PT409") return error("Draft was submitted. Reload it.", 409);
  if (updateError) return error("Unable to update the draft.", 500);
  if (!data) return error("Draft changed. Reload it and try again.", 409);
  return draftResponse(data, canEdit);
}
