import type { z } from "zod";
import type { draftInputSchema } from "./draft-schema";
import { parseMeasurementTranscript, type ParseResult } from "./parser";

type DraftInput = z.infer<typeof draftInputSchema>;
export interface StoredCapture {
  id: string; user_id: string; project_id: string; location_id: string; boq_item_id: string;
  source: "typed" | "wispr"; raw_transcript: string; extraction: ParseResult;
  idempotency_key: string; created_at: string;
}
export interface CaptureStore {
  getRole(userId: string, projectId: string): Promise<string | null>;
  isAllowedContext(projectId: string, locationId: string, boqItemId: string): Promise<boolean>;
  getByKey(userId: string, key: string): Promise<StoredCapture | null>;
  insertCapture(record: Omit<StoredCapture, "id" | "created_at">): Promise<{ data: StoredCapture | null; errorCode?: string }>;
}
export interface CaptureServiceResult { status: number; body: Record<string, unknown>; }
function matchesRequest(capture: StoredCapture, userId: string, input: DraftInput): boolean {
  return capture.user_id === userId && capture.project_id === input.projectId && capture.location_id === input.locationId && capture.boq_item_id === input.boqItemId && capture.source === input.source && capture.raw_transcript === input.transcript;
}
function responseCapture(capture: StoredCapture): Record<string, unknown> {
  return { id: capture.id, source: capture.source, raw_transcript: capture.raw_transcript, extraction: capture.extraction, created_at: capture.created_at };
}

/** Applies server-side role/context rules and persists a validated source-preserving draft. */
export async function createCaptureDraft(userId: string, input: DraftInput, store: CaptureStore): Promise<CaptureServiceResult> {
  if (await store.getRole(userId, input.projectId) !== "engineer") return { status: 403, body: { error: "Only assigned engineers can create captures." } };
  if (!await store.isAllowedContext(input.projectId, input.locationId, input.boqItemId)) return { status: 422, body: { error: "Location or BOQ item is outside this project context." } };
  const existing = await store.getByKey(userId, input.idempotencyKey);
  if (existing) return matchesRequest(existing, userId, input) ? { status: 200, body: responseCapture(existing) } : { status: 409, body: { error: "Idempotency key conflict." } };
  const record = {
    user_id: userId, project_id: input.projectId, location_id: input.locationId, boq_item_id: input.boqItemId,
    source: input.source, raw_transcript: input.transcript, extraction: parseMeasurementTranscript(input.transcript), idempotency_key: input.idempotencyKey
  };
  const saved = await store.insertCapture(record);
  if (saved.errorCode === "23505") {
    const raced = await store.getByKey(userId, input.idempotencyKey);
    if (raced && matchesRequest(raced, userId, input)) return { status: 200, body: responseCapture(raced) };
    return { status: 409, body: { error: "Idempotency key conflict." } };
  }
  if (!saved.data) return { status: 500, body: { error: "Unable to save draft." } };
  return { status: 201, body: responseCapture(saved.data) };
}
