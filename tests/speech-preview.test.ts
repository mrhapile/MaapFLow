import { describe, expect, it } from "vitest";
import { signSpeechPreview, verifySpeechPreview } from "../lib/server/speech-preview";

const userId = "00000000-0000-4000-8000-000000000001";
const input = {
  userId, audioHash: "a".repeat(64), provider: "openai", model: "gpt-transcribe",
  capture: {
    projectId: userId, locationId: userId, boqItemId: userId, idempotencyKey: userId,
    source: "speech" as const, transcript: "  motai 150 mm  "
  }
};

describe("speech transcript preview", () => {
  it("binds the returned transcript to its original user and context", () => {
    const token = signSpeechPreview(input, "test-key", 0);
    expect(verifySpeechPreview(token, "test-key", userId, 1)).toMatchObject(input);
    expect(verifySpeechPreview(token, "different-key", userId, 1)).toBeNull();
    expect(verifySpeechPreview(token, "test-key", "another-user", 1)).toBeNull();
    expect(verifySpeechPreview(token, "test-key", userId, 30 * 60_000 + 1)).toBeNull();
  });
});
