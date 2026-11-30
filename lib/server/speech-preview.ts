import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { speechDraftSchema } from "../measurement/draft-schema";

const previewSchema = z.object({
  capture: speechDraftSchema,
  userId: z.string().uuid(),
  audioHash: z.string().regex(/^[a-f0-9]{64}$/),
  provider: z.string(),
  model: z.string(),
  expires: z.number()
});
type SpeechPreview = z.infer<typeof previewSchema>;
const previewLifetime = 30 * 60_000;

function signature(body: string, key: string) {
  return createHmac("sha256", key).update("maapflow-speech-preview-v1:").update(body).digest();
}

export function signSpeechPreview(input: Omit<SpeechPreview, "expires">, key: string, now = Date.now()) {
  const body = Buffer.from(JSON.stringify({ ...input, expires: now + previewLifetime })).toString("base64url");
  return body + "." + signature(body, key).toString("base64url");
}

export function verifySpeechPreview(token: string, key: string, userId: string, now = Date.now()) {
  const [body, mac, extra] = token.split(".");
  if (!body || !mac || extra !== undefined || body.length > 90_000) return null;
  const provided = Buffer.from(mac, "base64url");
  const expected = signature(body, key);
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) return null;
  try {
    const result = previewSchema.safeParse(JSON.parse(Buffer.from(body, "base64url").toString()));
    if (result.success && result.data.expires >= now && result.data.userId === userId) return result.data;
  } catch {
    // Treat malformed proof like any other invalid preview.
  }
  return null;
}
