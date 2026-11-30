import { afterEach, describe, expect, it, vi } from "vitest";
import { createLlmExtractionAdapter, extractionProposalSchema } from "../lib/providers/llm";
import { encodeSpeechWave, maxRecordingSamples } from "../lib/measurement/recording";
import { createSpeechAdapter, isSupportedRecording } from "../lib/providers/speech";

describe("provider boundaries",()=>{
  it("keeps LLM extraction disabled without approved configuration",async()=>{
    const adapter=createLlmExtractionAdapter("", ""); expect(adapter.enabled).toBe(false);
    await expect(adapter.propose("length 2m")).rejects.toThrow("disabled");
  });
  it("validates constrained proposals and rejects extra authority fields",()=>{
    expect(extractionProposalSchema.safeParse({fields:[{name:"length",value:"2",unit:"m",evidence:"2m"}]}).success).toBe(true);
    expect(extractionProposalSchema.safeParse({fields:[{name:"length",value:"2",unit:"m",evidence:"2m",approved:true}]}).success).toBe(false);
    expect(extractionProposalSchema.safeParse({fields:[{name:"length",value:"2",unit:null,evidence:"2m"}],quantity:"4"}).success).toBe(false);
  });
  it("keeps direct speech disabled and rejects audio without network activity",async()=>{
    const adapter=createSpeechAdapter("", ""); expect(adapter.enabled).toBe(false);
    await expect(adapter.transcribe(new Blob(["not sent"]))).rejects.toThrow("disabled");
  });
});

describe("configured provider requests", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("encodes and validates a bounded WAV and sends transcription without changing the returned text", async () => {
    const wave = encodeSpeechWave([new Float32Array(1600)]);
    expect(await isSupportedRecording(wave)).toBe(true);
    expect(await isSupportedRecording(new Blob([new Uint8Array(46)], { type: "audio/wav" }))).toBe(false);
    const valid = await wave.arrayBuffer();
    const invalid = new DataView(valid);
    invalid.setUint32(24, 1, true);
    expect(await isSupportedRecording(new Blob([valid], { type: "audio/wav" }))).toBe(false);
    const oversized = new Uint8Array(44 + (maxRecordingSamples + 1) * 2);
    oversized.set(new Uint8Array(await wave.slice(0, 44).arrayBuffer()));
    const header = new DataView(oversized.buffer);
    header.setUint32(4, oversized.length - 8, true);
    header.setUint32(40, oversized.length - 44, true);
    expect(await isSupportedRecording(new Blob([oversized], { type: "audio/wav" }))).toBe(false);

    const fetchMock = vi.fn().mockResolvedValue(Response.json({ text: "  motai 150 mm  " }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await createSpeechAdapter("openai", "test-key").transcribe(wave)).toMatchObject({ transcript: "  motai 150 mm  ", model: "gpt-transcribe" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/audio/transcriptions");
    expect(init.body.get("file").type).toBe("audio/wav");
  });

  it("requests a strict schema without storing chat completions", async () => {
    const content = JSON.stringify({ fields: [{ name: "thickness", value: "150", unit: "mm", evidence: "150 mm thick" }] });
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content } }] }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await createLlmExtractionAdapter("openai", "test-key").propose("150 mm thick")).toEqual(JSON.parse(content));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      store: false, max_completion_tokens: 350, response_format: { json_schema: { strict: true } }
    });
  });
});
