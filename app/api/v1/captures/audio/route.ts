import { z } from "zod";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createCaptureDraft } from "@/lib/measurement/capture-service";
import { speechDraftSchema } from "@/lib/measurement/draft-schema";
import { maxAudioBytes } from "@/lib/measurement/recording";
import { isSupportedRecording, createSpeechAdapter } from "@/lib/providers/speech";
import { captureStore, meteredExtraction, takeCaptureQuota } from "@/lib/server/capture-store";
import { signSpeechPreview, verifySpeechPreview } from "@/lib/server/speech-preview";

const saveSchema = z.object({ preview: z.string().max(91_000), transcript: z.string().max(10_000).refine((text) => Boolean(text.trim())), allowAi: z.boolean() }).strict();
const maxRequestBytes = maxAudioBytes + 16 * 1024;
function error(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

async function readAudioForm(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxRequestBytes) {
        await reader.cancel();
        return null;
      }
      parts.push(new Uint8Array(value));
    }
    return await new Response(new Blob(parts), { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData();
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return error("Supabase is not configured.", 503);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return error("Authentication required.", 401);
  const key = process.env.SPEECH_API_KEY;
  const speech = createSpeechAdapter();
  if (!speech.enabled || !key) return error("Direct speech capture is disabled.", 503);
  const capture = captureStore(supabase);
  if (request.headers.get("content-type")?.startsWith("application/json")) {
    const input = saveSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return error("Invalid reviewed transcript.", 422);
    const preview = verifySpeechPreview(input.data.preview, key, user.id);
    if (!preview) return error("Recording preview expired or is invalid. Record again.", 422);
    const { audioHash, provider, model } = preview;
    const reviewedTranscript = input.data.transcript === preview.capture.transcript ? undefined : input.data.transcript;
    const result = await createCaptureDraft(user.id, { ...preview.capture, allowAi: input.data.allowAi }, capture, {
      metadata: { audioHash, provider, model, consentVersion: "openai-transcription-v1", ...(reviewedTranscript !== undefined && { reviewedTranscript }) },
      adapter: meteredExtraction(supabase)
    });
    return NextResponse.json(result.body, { status: result.status });
  }
  if (Number(request.headers.get("content-length")) > maxRequestBytes) return error("Recording exceeds 2 MiB.", 413);

  const form = await readAudioForm(request);
  if (!form || form.get("consent") !== "true") return error("Send a supported recording with explicit consent (2 MiB maximum).", 422);
  const audio = form.get("audio");
  if (!(audio instanceof Blob) || !await isSupportedRecording(audio)) return error("Send a supported WAV recording lasting up to 30 seconds.", 422);
  const input = speechDraftSchema.safeParse({
    source: "speech", transcript: "Pending transcription",
    projectId: form.get("projectId"), locationId: form.get("locationId"), boqItemId: form.get("boqItemId"),
    idempotencyKey: form.get("idempotencyKey"), allowAi: form.get("allowAi") === "true"
  });
  if (!input.success) return error("Invalid capture context.", 422);
  const { projectId, locationId, boqItemId } = input.data;
  if (await capture.getRole(user.id, projectId) !== "engineer") return error("Only assigned engineers can record.", 403);
  if (!await capture.isAllowedContext(projectId, locationId, boqItemId)) return error("Invalid project context.", 422);

  const purpose = form.get("purpose");
  if (purpose !== "preview" && purpose !== "correction") return error("Choose a recording purpose.", 422);
  const audioHash = createHash("sha256").update(Buffer.from(await audio.arrayBuffer())).digest("hex");
  if (!await takeCaptureQuota(supabase, "speech")) return error("Recording rate limit reached or temporarily unavailable. Try again shortly.", 429);
  let transcription;
  try {
    transcription = await speech.transcribe(audio);
  } catch {
    return error("Transcription failed. Retry your recording or use dictation or text.", 502);
  }
  if (purpose === "correction") return NextResponse.json({ transcript: transcription.transcript });
  const preview = signSpeechPreview({
    userId: user.id, audioHash, provider: transcription.provider, model: transcription.model,
    capture: { ...input.data, transcript: transcription.transcript }
  }, key);
  return NextResponse.json({ transcript: transcription.transcript, preview });
}
