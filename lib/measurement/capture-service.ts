import type { z } from "zod";
import type { draftInputSchema, speechDraftSchema } from "./draft-schema";
import type { ParseResult } from "./parser";
import { extractDraft } from "./extract";
import type { LlmExtractionAdapter } from "../providers/llm";

export type DraftInput = z.infer<typeof draftInputSchema> | z.infer<typeof speechDraftSchema>;
export type SourceMetadata = { provider?: string; model?: string; audioHash?: string; consentVersion?: string; reviewedTranscript?: string; allowAi?: boolean };
export interface StoredCapture {
  id: string; user_id: string; project_id: string; location_id: string; boq_item_id: string;
  source: DraftInput["source"]; source_metadata?: SourceMetadata; raw_transcript: string; extraction: ParseResult;
  idempotency_key: string; created_at: string;
}
export interface CaptureStore {
  getRole(userId: string, projectId: string): Promise<string | null>;
  isAllowedContext(projectId: string, locationId: string, boqItemId: string): Promise<boolean>;
  getByKey(userId: string, key: string): Promise<StoredCapture | null>;
  insertCapture(record: Omit<StoredCapture, "id" | "created_at">): Promise<{ data: StoredCapture | null; errorCode?: string }>;
}
export interface CaptureServiceResult { status: number; body: Record<string, unknown>; }
function matchesRequest(capture: StoredCapture, userId: string, input: DraftInput, metadata?: SourceMetadata): boolean {
  return capture.user_id === userId && capture.project_id === input.projectId && capture.location_id === input.locationId && capture.boq_item_id === input.boqItemId && capture.source === input.source && (input.source === "speech" ? (capture.source_metadata?.audioHash === metadata?.audioHash && capture.source_metadata?.reviewedTranscript === metadata?.reviewedTranscript) : capture.raw_transcript === input.transcript) && Boolean(capture.source_metadata?.allowAi) === Boolean(input.allowAi);
}
export function responseCapture(capture: StoredCapture): Record<string, unknown> {
  const { provider, model, allowAi, consentVersion } = capture.source_metadata ?? {};
  return { id: capture.id, source: capture.source, raw_transcript: capture.raw_transcript, extraction: capture.extraction, source_metadata: { provider, model, allowAi, consentVersion }, created_at: capture.created_at };
}

/** Applies server-side role/context rules and persists a validated source-preserving draft. */
export async function createCaptureDraft(userId: string, input: DraftInput, store: CaptureStore, options: { metadata?: SourceMetadata; adapter?: LlmExtractionAdapter; admit?: () => Promise<boolean> } = {}): Promise<CaptureServiceResult> {
  if (await store.getRole(userId, input.projectId) !== "engineer") return { status: 403, body: { error: "Only assigned engineers can create captures." } };
  if (!await store.isAllowedContext(input.projectId, input.locationId, input.boqItemId)) return { status: 422, body: { error: "Location or BOQ item is outside this project context." } };
  const existing = await store.getByKey(userId, input.idempotencyKey);
  if (existing) return matchesRequest(existing, userId, input, options.metadata) ? { status: 200, body: responseCapture(existing) } : { status: 409, body: { error: "Idempotency key conflict." } };
  if (options.admit && !await options.admit()) return { status: 429, body: { error: "Capture rate limit reached or temporarily unavailable. Try again shortly." } };
  const record = {
    user_id: userId, project_id: input.projectId, location_id: input.locationId, boq_item_id: input.boqItemId,
    source: input.source, raw_transcript: input.transcript, extraction: await extractDraft(options.metadata?.reviewedTranscript ?? input.transcript, input.allowAi ? options.adapter : undefined), idempotency_key: input.idempotencyKey,
    source_metadata: { ...options.metadata, allowAi: Boolean(input.allowAi) }
  };
  const saved = await store.insertCapture(record);
  if (saved.errorCode === "23505") {
    const raced = await store.getByKey(userId, input.idempotencyKey);
    if (raced && matchesRequest(raced, userId, input, options.metadata)) return { status: 200, body: responseCapture(raced) };
    return { status: 409, body: { error: "Idempotency key conflict." } };
  }
  if (!saved.data) return { status: 500, body: { error: "Unable to save draft." } };
  return { status: 201, body: responseCapture(saved.data) };
}
